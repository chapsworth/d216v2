-- ============================================================
-- District 216 — Full Notification & Messaging Infrastructure
-- Run in Supabase SQL Editor
-- ============================================================

-- ────────────────────────────────────────────────────────────
-- 1. NOTIFICATION PREFERENCES TABLE
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.notification_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email TEXT NOT NULL UNIQUE,
  -- Channel toggles
  email_enabled BOOLEAN DEFAULT TRUE,
  push_enabled BOOLEAN DEFAULT TRUE,
  in_app_enabled BOOLEAN DEFAULT TRUE,
  -- Category toggles
  events_enabled BOOLEAN DEFAULT TRUE,
  rsvp_enabled BOOLEAN DEFAULT TRUE,
  membership_enabled BOOLEAN DEFAULT TRUE,
  community_enabled BOOLEAN DEFAULT TRUE,
  volunteer_enabled BOOLEAN DEFAULT TRUE,
  system_enabled BOOLEAN DEFAULT TRUE,
  -- Quiet hours (UTC)
  quiet_start TIME,
  quiet_end TIME,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notif_prefs_email ON public.notification_preferences (user_email);

ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY notif_prefs_own ON public.notification_preferences
  FOR ALL TO authenticated
  USING (user_email = auth.email())
  WITH CHECK (user_email = auth.email());

CREATE POLICY notif_prefs_admin ON public.notification_preferences
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ────────────────────────────────────────────────────────────
-- 2. PUSH TOKENS TABLE
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.push_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email TEXT NOT NULL,
  token TEXT NOT NULL,
  platform TEXT CHECK (platform IN ('ios', 'android', 'web')),
  device_name TEXT,
  active BOOLEAN DEFAULT TRUE,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_push_tokens_email ON public.push_tokens (user_email);
CREATE UNIQUE INDEX IF NOT EXISTS idx_push_tokens_unique ON public.push_tokens (token);

ALTER TABLE public.push_tokens ENABLE ROW LEVEL SECURITY;

CREATE POLICY push_tokens_own ON public.push_tokens
  FOR ALL TO authenticated
  USING (user_email = auth.email())
  WITH CHECK (user_email = auth.email());

CREATE POLICY push_tokens_admin ON public.push_tokens
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ────────────────────────────────────────────────────────────
-- 3. NOTIFICATION TEMPLATES TABLE (pre-made notifications)
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.notification_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT CHECK (type IN ('event','rsvp','membership','community','volunteer','system','message')),
  channels TEXT[] DEFAULT '{in_app,email,push}',
  action_url TEXT,
  active BOOLEAN DEFAULT TRUE,
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.notification_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY notif_templates_read ON public.notification_templates
  FOR SELECT TO authenticated USING (true);

CREATE POLICY notif_templates_admin ON public.notification_templates
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ────────────────────────────────────────────────────────────
-- 4. EXPAND NOTIFICATIONS TABLE
-- Add missing columns and update type check constraint
-- ────────────────────────────────────────────────────────────

-- Add missing columns for existing databases
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS action_url TEXT;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS related_id TEXT;

-- Add missing columns on members for sync compatibility
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS circle_so_id TEXT;
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS profile_photo_url TEXT;
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS last_sync_date TIMESTAMPTZ;
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS assessment_data JSONB;
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS assessment_completed BOOLEAN DEFAULT FALSE;

-- Add missing sync columns on events
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS eventbrite_last_sync TIMESTAMPTZ;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS humanitix_last_sync TIMESTAMPTZ;

-- Add delivery channel tracking
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS channel TEXT DEFAULT 'in_app';
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS email_sent BOOLEAN DEFAULT FALSE;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS push_sent BOOLEAN DEFAULT FALSE;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS email_sent_at TIMESTAMPTZ;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS push_sent_at TIMESTAMPTZ;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS template_slug TEXT;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}';

-- Update the type check constraint to include new types
ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check
  CHECK (type IN ('event','rsvp','membership','community','volunteer','system','message','volunteer_message'));

-- ────────────────────────────────────────────────────────────
-- 5. SEED NOTIFICATION TEMPLATES
-- ────────────────────────────────────────────────────────────
INSERT INTO public.notification_templates (slug, title, message, type, channels, action_url) VALUES
  -- Event notifications
  ('new_event', 'New Event: {{event_name}}', 'A new event has been posted: {{event_name}}. Check it out!', 'event', '{in_app,email,push}', '/Events'),
  ('event_reminder', 'Reminder: {{event_name}} is tomorrow!', '{{event_name}} is happening tomorrow at {{event_time}}. Don''t forget!', 'event', '{in_app,email,push}', '/Events'),
  ('event_cancelled', 'Event Cancelled: {{event_name}}', '{{event_name}} has been cancelled. We apologize for the inconvenience.', 'event', '{in_app,email,push}', '/Events'),
  ('event_updated', 'Event Updated: {{event_name}}', '{{event_name}} details have been updated. Check the latest info.', 'event', '{in_app,email}', '/Events'),

  -- RSVP notifications
  ('rsvp_confirmed', 'RSVP Confirmed!', 'Your RSVP for {{event_name}} has been confirmed. PIN: {{pin}}', 'rsvp', '{in_app,email}', '/Events'),
  ('rsvp_cancelled', 'RSVP Cancelled', 'Your RSVP for {{event_name}} has been cancelled.', 'rsvp', '{in_app,email}', '/Events'),
  ('rsvp_waitlisted', 'Waitlisted for {{event_name}}', 'You''re on the waitlist for {{event_name}}. We''ll notify you when a spot opens.', 'rsvp', '{in_app,email}', '/Events'),

  -- Membership notifications
  ('welcome_member', 'Welcome to District 216!', 'Your {{tier}} membership is now active. Explore events and connect!', 'membership', '{in_app,email,push}', '/Profile'),
  ('subscription_renewed', 'Membership Renewed', 'Your {{tier}} membership has been renewed. Thanks for being part of D216!', 'membership', '{in_app,email}', '/Profile'),
  ('subscription_expiring', 'Membership Expiring Soon', 'Your {{tier}} membership expires in {{days}} days. Renew to keep your benefits.', 'membership', '{in_app,email,push}', '/Memberships'),
  ('subscription_expired', 'Membership Expired', 'Your {{tier}} membership has expired. Renew to continue accessing benefits.', 'membership', '{in_app,email,push}', '/Memberships'),
  ('subscription_changed', 'Subscription Updated', 'Your subscription status has changed to: {{status}}.', 'membership', '{in_app,email}', '/Profile'),

  -- Community / messaging notifications
  ('new_message', 'New message in {{thread_name}}', '{{sender_name}}: {{preview}}', 'message', '{in_app,push}', '/Community'),
  ('thread_mention', 'You were mentioned in {{thread_name}}', '{{sender_name}} mentioned you: {{preview}}', 'message', '{in_app,push}', '/Community'),
  ('thread_invite', 'Added to {{thread_name}}', 'You''ve been added to the {{thread_name}} thread.', 'community', '{in_app,push}', '/Community'),

  -- Volunteer notifications
  ('volunteer_assigned', 'Volunteer Assignment', 'You''ve been assigned to volunteer at {{event_name}}.', 'volunteer', '{in_app,email,push}', '/Events'),
  ('volunteer_reminder', 'Shift Reminder', 'Your volunteer shift for {{event_name}} starts in {{hours}} hours.', 'volunteer', '{in_app,email,push}', '/Events'),
  ('volunteer_thankyou', 'Thanks for Volunteering!', 'Thank you for volunteering at {{event_name}}! You made a difference.', 'volunteer', '{in_app,email}', '/Events'),

  -- Check-in notifications
  ('checkin_confirmed', 'Checked In!', 'You''ve been checked in to {{event_name}}. Enjoy!', 'event', '{in_app,push}', '/Events'),

  -- System notifications
  ('system_announcement', '{{title}}', '{{message}}', 'system', '{in_app,email,push}', NULL),
  ('system_maintenance', 'Scheduled Maintenance', 'District 216 will be under maintenance on {{date}}. Some features may be unavailable.', 'system', '{in_app,email}', NULL),
  ('app_update', 'App Update Available', 'A new version of the District 216 app is available. Update for the latest features!', 'system', '{in_app,push}', NULL)
ON CONFLICT (slug) DO NOTHING;

-- ────────────────────────────────────────────────────────────
-- 6. HELPER: Create notification + respect preferences
-- ────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.create_notification(
  p_user_email TEXT,
  p_title TEXT,
  p_message TEXT,
  p_type TEXT DEFAULT 'system',
  p_action_url TEXT DEFAULT NULL,
  p_related_id TEXT DEFAULT NULL,
  p_template_slug TEXT DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}'
)
RETURNS UUID AS $$
DECLARE
  v_id UUID;
  v_prefs RECORD;
  v_category_enabled BOOLEAN := TRUE;
BEGIN
  -- Check preferences
  SELECT * INTO v_prefs FROM public.notification_preferences WHERE user_email = p_user_email;

  -- If preferences exist, check category toggle
  IF v_prefs IS NOT NULL THEN
    CASE p_type
      WHEN 'event' THEN v_category_enabled := v_prefs.events_enabled;
      WHEN 'rsvp' THEN v_category_enabled := v_prefs.rsvp_enabled;
      WHEN 'membership' THEN v_category_enabled := v_prefs.membership_enabled;
      WHEN 'community', 'message' THEN v_category_enabled := v_prefs.community_enabled;
      WHEN 'volunteer', 'volunteer_message' THEN v_category_enabled := v_prefs.volunteer_enabled;
      WHEN 'system' THEN v_category_enabled := v_prefs.system_enabled;
      ELSE v_category_enabled := TRUE;
    END CASE;

    -- Skip if user has this category disabled
    IF NOT v_category_enabled THEN RETURN NULL; END IF;
    -- Skip if in-app notifications are completely disabled
    IF NOT v_prefs.in_app_enabled THEN RETURN NULL; END IF;
  END IF;

  INSERT INTO public.notifications (user_email, title, message, type, action_url, related_id, template_slug, metadata)
  VALUES (p_user_email, p_title, p_message, p_type, p_action_url, p_related_id, p_template_slug, p_metadata)
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ────────────────────────────────────────────────────────────
-- 7. HELPER: Broadcast notification to all active subscribers
-- ────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.broadcast_notification(
  p_title TEXT,
  p_message TEXT,
  p_type TEXT DEFAULT 'system',
  p_action_url TEXT DEFAULT NULL,
  p_related_id TEXT DEFAULT NULL
)
RETURNS INT AS $$
DECLARE
  v_count INT := 0;
  v_email TEXT;
BEGIN
  FOR v_email IN
    SELECT DISTINCT s.user_email FROM public.subscriptions s WHERE s.status = 'active'
  LOOP
    PERFORM public.create_notification(v_email, p_title, p_message, p_type, p_action_url, p_related_id);
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ────────────────────────────────────────────────────────────
-- 8. UPDATE EXISTING TRIGGERS to use create_notification()
-- ────────────────────────────────────────────────────────────

-- 8a. RSVP trigger
CREATE OR REPLACE FUNCTION notify_on_rsvp()
RETURNS TRIGGER AS $$
BEGIN
  PERFORM public.create_notification(
    NEW.user_email,
    'RSVP Confirmed',
    'Your RSVP has been confirmed. Your check-in PIN is: ' || COALESCE(NEW.pin, 'N/A'),
    'rsvp',
    '/Events',
    NEW.id::text,
    'rsvp_confirmed',
    jsonb_build_object('pin', NEW.pin)
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 8b. Subscription created trigger
CREATE OR REPLACE FUNCTION notify_on_subscription()
RETURNS TRIGGER AS $$
BEGIN
  PERFORM public.create_notification(
    NEW.user_email,
    'Welcome to District 216!',
    'Your ' || COALESCE(NEW.membership_tier, 'membership') || ' membership is now active. Explore events, connect with the community, and enjoy your benefits.',
    'membership',
    '/Profile',
    NEW.id::text,
    'welcome_member',
    jsonb_build_object('tier', NEW.membership_tier)
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 8c. Subscription status change trigger
CREATE OR REPLACE FUNCTION notify_on_subscription_change()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    PERFORM public.create_notification(
      NEW.user_email,
      'Subscription Updated',
      'Your subscription status has changed to: ' || NEW.status,
      'membership',
      '/Profile',
      NEW.id::text,
      'subscription_changed',
      jsonb_build_object('status', NEW.status, 'tier', NEW.membership_tier)
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 8d. Check-in trigger
CREATE OR REPLACE FUNCTION notify_on_checkin()
RETURNS TRIGGER AS $$
DECLARE
  v_event_title TEXT;
BEGIN
  SELECT title INTO v_event_title FROM public.events WHERE id::text = NEW.event_id::text;
  PERFORM public.create_notification(
    NEW.user_email,
    'Checked In!',
    'You have been checked in to ' || COALESCE(v_event_title, 'the event') || '. Enjoy!',
    'event',
    '/Events',
    NEW.id::text,
    'checkin_confirmed',
    jsonb_build_object('event_name', v_event_title)
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 8e. Volunteer assignment trigger
CREATE OR REPLACE FUNCTION notify_on_volunteer_assignment()
RETURNS TRIGGER AS $$
DECLARE
  v_event_title TEXT;
  v_shift RECORD;
BEGIN
  IF NEW.volunteer_email IS NULL THEN RETURN NEW; END IF;

  -- Look up the event title via shift → event
  SELECT * INTO v_shift FROM public.volunteer_shifts WHERE id = NEW.shift_id;
  IF v_shift IS NOT NULL THEN
    SELECT title INTO v_event_title FROM public.events WHERE id = v_shift.event_id;
  END IF;

  PERFORM public.create_notification(
    NEW.volunteer_email,
    'Volunteer Assignment',
    'You have been assigned to volunteer at: ' || COALESCE(v_event_title, 'an upcoming event'),
    'volunteer',
    '/Events',
    NEW.id::text,
    'volunteer_assigned',
    jsonb_build_object('event_name', v_event_title)
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 8f. New event trigger (broadcast to all subscribers)
CREATE OR REPLACE FUNCTION notify_on_new_event()
RETURNS TRIGGER AS $$
BEGIN
  PERFORM public.broadcast_notification(
    'New Event: ' || NEW.title,
    COALESCE(LEFT(NEW.description, 120), 'Check out this new event!'),
    'event',
    '/Events',
    NEW.id::text
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ────────────────────────────────────────────────────────────
-- 9. NEW TRIGGERS: Message & Community notifications
-- ────────────────────────────────────────────────────────────

-- 9a. Notify thread members on new message
CREATE OR REPLACE FUNCTION notify_on_new_message()
RETURNS TRIGGER AS $$
DECLARE
  v_thread RECORD;
  v_member_email TEXT;
BEGIN
  IF NEW.thread_id IS NULL THEN RETURN NEW; END IF;

  SELECT * INTO v_thread FROM public.message_threads WHERE id = NEW.thread_id;
  IF v_thread IS NULL THEN RETURN NEW; END IF;

  -- For channels, skip individual notifications (too many)
  IF v_thread.type = 'channel' THEN RETURN NEW; END IF;

  -- Notify DM/group members (except sender)
  IF v_thread.member_emails IS NOT NULL THEN
    FOREACH v_member_email IN ARRAY v_thread.member_emails
    LOOP
      IF v_member_email != NEW.user_email THEN
        PERFORM public.create_notification(
          v_member_email,
          'New message in ' || v_thread.name,
          COALESCE(NEW.user_name, 'Someone') || ': ' || LEFT(COALESCE(NEW.message, ''), 80),
          'message',
          '/Community',
          NEW.thread_id::text,
          'new_message',
          jsonb_build_object('thread_id', NEW.thread_id, 'sender', NEW.user_name)
        );
      END IF;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_notify_new_message ON public.chat_messages;
CREATE TRIGGER trg_notify_new_message
  AFTER INSERT ON public.chat_messages
  FOR EACH ROW EXECUTE FUNCTION notify_on_new_message();

-- 9b. Notify when added to a thread
CREATE OR REPLACE FUNCTION notify_on_thread_member_added()
RETURNS TRIGGER AS $$
DECLARE
  v_new_emails TEXT[];
  v_old_emails TEXT[];
  v_email TEXT;
BEGIN
  v_new_emails := COALESCE(NEW.member_emails, '{}');
  v_old_emails := COALESCE(OLD.member_emails, '{}');

  -- Find newly added emails
  FOREACH v_email IN ARRAY v_new_emails
  LOOP
    IF NOT (v_email = ANY(v_old_emails)) THEN
      PERFORM public.create_notification(
        v_email,
        'Added to ' || NEW.name,
        'You''ve been added to the ' || NEW.name || ' thread.',
        'community',
        '/Community',
        NEW.id::text,
        'thread_invite'
      );
    END IF;
  END LOOP;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_notify_thread_member_added ON public.message_threads;
CREATE TRIGGER trg_notify_thread_member_added
  AFTER UPDATE ON public.message_threads
  FOR EACH ROW EXECUTE FUNCTION notify_on_thread_member_added();

-- ────────────────────────────────────────────────────────────
-- 10. GRANT EXECUTE to authenticated role for helper functions
-- ────────────────────────────────────────────────────────────
GRANT EXECUTE ON FUNCTION public.create_notification TO authenticated;
GRANT EXECUTE ON FUNCTION public.broadcast_notification TO authenticated;

-- ────────────────────────────────────────────────────────────
-- 11. ENABLE REALTIME on notifications table
-- ────────────────────────────────────────────────────────────
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
