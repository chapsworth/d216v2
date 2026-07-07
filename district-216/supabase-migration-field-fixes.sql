-- District 216 — Field Mismatch Fixes Migration
-- Run this in Supabase SQL Editor to fix all schema/trigger mismatches
-- Safe to run multiple times
-- ============================================================

-- 1. Fix RSVP notification trigger: check_in_pin → pin
CREATE OR REPLACE FUNCTION notify_on_rsvp()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.notifications (user_email, title, message, type, action_url, related_id)
  VALUES (
    NEW.user_email,
    'RSVP Confirmed',
    'Your RSVP has been confirmed. Your check-in PIN is: ' || COALESCE(NEW.pin, 'N/A'),
    'rsvp',
    '/Events',
    NEW.id::text
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Fix subscription notification trigger: tier → membership_tier
CREATE OR REPLACE FUNCTION notify_on_subscription()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.notifications (user_email, title, message, type, action_url, related_id)
  VALUES (
    NEW.user_email,
    'Welcome to District 216!',
    'Your ' || COALESCE(NEW.membership_tier, 'membership') || ' membership is now active. Explore events, connect with the community, and enjoy your benefits.',
    'membership',
    '/Profile',
    NEW.id::text
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Fix volunteer assignment trigger: user_id → volunteer_email
CREATE OR REPLACE FUNCTION notify_on_volunteer_assignment()
RETURNS TRIGGER AS $$
DECLARE
  v_email TEXT;
  v_event_title TEXT;
BEGIN
  v_email := NEW.volunteer_email;
  SELECT title INTO v_event_title FROM public.events WHERE id::text = NEW.event_id;

  IF v_email IS NOT NULL THEN
    INSERT INTO public.notifications (user_email, title, message, type, action_url, related_id)
    VALUES (
      v_email,
      'Volunteer Assignment',
      'You have been assigned to volunteer at: ' || COALESCE(v_event_title, 'an upcoming event'),
      'task',
      '/Events',
      NEW.id::text
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Add authnet_transaction_id to orders table
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS authnet_transaction_id TEXT;

-- 5. Add rsvp_date to rsvps table (used by web & mobile)
ALTER TABLE public.rsvps ADD COLUMN IF NOT EXISTS rsvp_date TIMESTAMPTZ;

-- 6. Add canceled to rsvps status CHECK (expand constraint)
-- Drop old constraint and re-create with 'canceled' included
ALTER TABLE public.rsvps DROP CONSTRAINT IF EXISTS rsvps_status_check;
ALTER TABLE public.rsvps ADD CONSTRAINT rsvps_status_check
  CHECK (status IN ('going', 'maybe', 'not_going', 'canceled'));

-- 7. Add missing tables referenced in code

-- notification_preferences
CREATE TABLE IF NOT EXISTS public.notification_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email TEXT NOT NULL UNIQUE,
  push_enabled BOOLEAN DEFAULT TRUE,
  email_enabled BOOLEAN DEFAULT TRUE,
  event_reminders BOOLEAN DEFAULT TRUE,
  community_messages BOOLEAN DEFAULT TRUE,
  membership_updates BOOLEAN DEFAULT TRUE,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS notification_preferences_own ON public.notification_preferences;
CREATE POLICY notification_preferences_own ON public.notification_preferences
  FOR ALL TO authenticated
  USING (user_email = auth.email())
  WITH CHECK (user_email = auth.email());

-- push_tokens
CREATE TABLE IF NOT EXISTS public.push_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email TEXT NOT NULL,
  token TEXT NOT NULL,
  platform TEXT DEFAULT 'ios' CHECK (platform IN ('ios', 'android', 'web')),
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_email, token)
);
ALTER TABLE public.push_tokens ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS push_tokens_own ON public.push_tokens;
CREATE POLICY push_tokens_own ON public.push_tokens
  FOR ALL TO authenticated
  USING (user_email = auth.email())
  WITH CHECK (user_email = auth.email());

-- notification_templates (admin-managed)
CREATE TABLE IF NOT EXISTS public.notification_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  type TEXT DEFAULT 'general',
  variables JSONB DEFAULT '[]',
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.notification_templates ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS admin_all_templates ON public.notification_templates;
CREATE POLICY admin_all_templates ON public.notification_templates
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS staff_read_templates ON public.notification_templates;
CREATE POLICY staff_read_templates ON public.notification_templates
  FOR SELECT TO authenticated USING (public.is_staff());

-- message_threads
CREATE TABLE IF NOT EXISTS public.message_threads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  channel TEXT NOT NULL,
  title TEXT,
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.message_threads ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS message_threads_auth ON public.message_threads;
CREATE POLICY message_threads_auth ON public.message_threads
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 8. Add indexes for new tables
CREATE INDEX IF NOT EXISTS idx_notification_preferences_email ON public.notification_preferences (user_email);
CREATE INDEX IF NOT EXISTS idx_push_tokens_email ON public.push_tokens (user_email);
CREATE INDEX IF NOT EXISTS idx_message_threads_channel ON public.message_threads (channel);
