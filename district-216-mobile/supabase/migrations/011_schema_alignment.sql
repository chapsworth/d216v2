-- ============================================================
-- District 216 — Schema Alignment Migration
-- Run in Supabase SQL Editor (Dashboard → SQL Editor → New Query)
-- Safe to run multiple times (IF NOT EXISTS / DO $$ guards)
-- ============================================================

-- ────────────────────────────────────────────────────────────
-- 1. VENDOR_CHECK_INS: add missing operational columns
-- ────────────────────────────────────────────────────────────
ALTER TABLE public.vendor_check_ins ADD COLUMN IF NOT EXISTS contact_person TEXT;
ALTER TABLE public.vendor_check_ins ADD COLUMN IF NOT EXISTS contact_email TEXT;
ALTER TABLE public.vendor_check_ins ADD COLUMN IF NOT EXISTS contact_phone TEXT;
ALTER TABLE public.vendor_check_ins ADD COLUMN IF NOT EXISTS setup_location TEXT;
ALTER TABLE public.vendor_check_ins ADD COLUMN IF NOT EXISTS equipment_notes TEXT;
ALTER TABLE public.vendor_check_ins ADD COLUMN IF NOT EXISTS category TEXT;
ALTER TABLE public.vendor_check_ins ADD COLUMN IF NOT EXISTS notes TEXT;

-- ────────────────────────────────────────────────────────────
-- 2. GUEST_ENTRIES: add notes column
-- ────────────────────────────────────────────────────────────
ALTER TABLE public.guest_entries ADD COLUMN IF NOT EXISTS notes TEXT;

-- ────────────────────────────────────────────────────────────
-- 3. NOTIFICATIONS: expand type constraint to include all
--    types the app actually sends
-- ────────────────────────────────────────────────────────────
DO $$
BEGIN
  ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
  ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check
    CHECK (type IN (
      'event', 'rsvp', 'membership', 'system', 'task',
      'community', 'volunteer', 'message', 'volunteer_message'
    ));
EXCEPTION WHEN others THEN
  NULL;
END $$;

-- ────────────────────────────────────────────────────────────
-- 4. NOTIFICATIONS: add extended columns from migration 004
--    (safe if already exists)
-- ────────────────────────────────────────────────────────────
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS is_read BOOLEAN DEFAULT FALSE;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS channel TEXT DEFAULT 'in_app';
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS email_sent BOOLEAN DEFAULT FALSE;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS push_sent BOOLEAN DEFAULT FALSE;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS email_sent_at TIMESTAMPTZ;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS push_sent_at TIMESTAMPTZ;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS template_slug TEXT;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}';

-- ────────────────────────────────────────────────────────────
-- 5. EVENT_CHECK_INS: expand check_in_method constraint
-- ────────────────────────────────────────────────────────────
DO $$
BEGIN
  ALTER TABLE public.event_check_ins DROP CONSTRAINT IF EXISTS event_check_ins_check_in_method_check;
  ALTER TABLE public.event_check_ins ADD CONSTRAINT event_check_ins_check_in_method_check
    CHECK (check_in_method IN ('qr_code', 'qr', 'qr_scan', 'manual', 'kiosk', 'mobile_app', 'pin'));
EXCEPTION WHEN others THEN
  NULL;
END $$;

-- ────────────────────────────────────────────────────────────
-- 6. EVENT_CHECKLIST_TASKS: add missing columns
-- ────────────────────────────────────────────────────────────
ALTER TABLE public.event_checklist_tasks ADD COLUMN IF NOT EXISTS task_category TEXT;
ALTER TABLE public.event_checklist_tasks ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE public.event_checklist_tasks ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;
ALTER TABLE public.event_checklist_tasks ADD COLUMN IF NOT EXISTS completed_by TEXT;

-- ────────────────────────────────────────────────────────────
-- 7. EVENTS: ensure all sync-related columns exist
-- ────────────────────────────────────────────────────────────
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS eventbrite_id TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS eventbrite_url TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS eventbrite_discount_url TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS eventbrite_last_sync TIMESTAMPTZ;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS humanitix_id TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS humanitix_url TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS humanitix_last_sync TIMESTAMPTZ;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS category TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS recurrence TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS recurrence_end_date TIMESTAMPTZ;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS series_id TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS organizer TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS tags JSONB DEFAULT '[]';
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS social_url TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS latitude NUMERIC;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS longitude NUMERIC;

-- ────────────────────────────────────────────────────────────
-- 8. MEMBERS: ensure all columns exist
-- ────────────────────────────────────────────────────────────
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS user_email TEXT;
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS annual_guest_allowance INTEGER DEFAULT 0;
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS circle_so_id TEXT;
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS wordpress_id TEXT;
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS profile_photo_url TEXT;
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS last_sync_date TIMESTAMPTZ;

-- ────────────────────────────────────────────────────────────
-- 9. VOLUNTEERS & COMPS: ensure status index for fast lookup
-- ────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_volunteers_event ON public.volunteers (event_id);
CREATE INDEX IF NOT EXISTS idx_volunteers_status ON public.volunteers (status);
CREATE INDEX IF NOT EXISTS idx_comps_event ON public.comps (event_id);
CREATE INDEX IF NOT EXISTS idx_comps_status ON public.comps (status);
CREATE INDEX IF NOT EXISTS idx_vendor_check_ins_event ON public.vendor_check_ins (event_id);
CREATE INDEX IF NOT EXISTS idx_vendor_check_ins_status ON public.vendor_check_ins (status);
CREATE INDEX IF NOT EXISTS idx_guest_entries_event ON public.guest_entries (event_id);
CREATE INDEX IF NOT EXISTS idx_notifications_email ON public.notifications (user_email);
CREATE INDEX IF NOT EXISTS idx_notifications_read ON public.notifications (read);

-- ────────────────────────────────────────────────────────────
-- 10. PUSH_TOKENS table (needed for mobile push notifications)
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.push_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE,
  platform TEXT CHECK (platform IN ('ios', 'android', 'web')),
  is_active BOOLEAN DEFAULT TRUE,
  last_seen TIMESTAMPTZ DEFAULT NOW(),
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_push_tokens_email ON public.push_tokens (user_email);
CREATE INDEX IF NOT EXISTS idx_push_tokens_token ON public.push_tokens (token);

ALTER TABLE public.push_tokens ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  DROP POLICY IF EXISTS "push_tokens_own" ON public.push_tokens;
  CREATE POLICY "push_tokens_own" ON public.push_tokens
    FOR ALL TO authenticated
    USING (user_email = auth.email())
    WITH CHECK (user_email = auth.email());
EXCEPTION WHEN others THEN NULL;
END $$;

-- ────────────────────────────────────────────────────────────
-- 11. NOTIFICATION_PREFERENCES table
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.notification_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email TEXT NOT NULL UNIQUE,
  email_enabled BOOLEAN DEFAULT TRUE,
  push_enabled BOOLEAN DEFAULT TRUE,
  in_app_enabled BOOLEAN DEFAULT TRUE,
  events_enabled BOOLEAN DEFAULT TRUE,
  rsvp_enabled BOOLEAN DEFAULT TRUE,
  membership_enabled BOOLEAN DEFAULT TRUE,
  community_enabled BOOLEAN DEFAULT TRUE,
  volunteer_enabled BOOLEAN DEFAULT TRUE,
  system_enabled BOOLEAN DEFAULT TRUE,
  quiet_start TIME,
  quiet_end TIME,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notif_prefs_email ON public.notification_preferences (user_email);

ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  DROP POLICY IF EXISTS "notif_prefs_own" ON public.notification_preferences;
  CREATE POLICY "notif_prefs_own" ON public.notification_preferences
    FOR ALL TO authenticated
    USING (user_email = auth.email())
    WITH CHECK (user_email = auth.email());
  DROP POLICY IF EXISTS "notif_prefs_admin" ON public.notification_preferences;
  CREATE POLICY "notif_prefs_admin" ON public.notification_preferences
    FOR ALL TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());
EXCEPTION WHEN others THEN NULL;
END $$;

-- ────────────────────────────────────────────────────────────
-- 12. RLS policies for new/missing tables
-- ────────────────────────────────────────────────────────────
DO $$
BEGIN
  -- vendor_check_ins
  ALTER TABLE public.vendor_check_ins ENABLE ROW LEVEL SECURITY;
  DROP POLICY IF EXISTS "vendor_check_ins_select" ON public.vendor_check_ins;
  CREATE POLICY "vendor_check_ins_select" ON public.vendor_check_ins
    FOR SELECT USING (auth.role() = 'authenticated');
  DROP POLICY IF EXISTS "vendor_check_ins_insert" ON public.vendor_check_ins;
  CREATE POLICY "vendor_check_ins_insert" ON public.vendor_check_ins
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');
  DROP POLICY IF EXISTS "vendor_check_ins_update" ON public.vendor_check_ins;
  CREATE POLICY "vendor_check_ins_update" ON public.vendor_check_ins
    FOR UPDATE USING (auth.role() = 'authenticated');
  DROP POLICY IF EXISTS "vendor_check_ins_delete" ON public.vendor_check_ins;
  CREATE POLICY "vendor_check_ins_delete" ON public.vendor_check_ins
    FOR DELETE USING (auth.role() = 'authenticated');

  -- guest_entries
  ALTER TABLE public.guest_entries ENABLE ROW LEVEL SECURITY;
  DROP POLICY IF EXISTS "guest_entries_select" ON public.guest_entries;
  CREATE POLICY "guest_entries_select" ON public.guest_entries
    FOR SELECT USING (auth.role() = 'authenticated');
  DROP POLICY IF EXISTS "guest_entries_insert" ON public.guest_entries;
  CREATE POLICY "guest_entries_insert" ON public.guest_entries
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');
  DROP POLICY IF EXISTS "guest_entries_update" ON public.guest_entries;
  CREATE POLICY "guest_entries_update" ON public.guest_entries
    FOR UPDATE USING (auth.role() = 'authenticated');

  -- notifications (ensure write policies exist)
  DROP POLICY IF EXISTS "notifications_insert" ON public.notifications;
  CREATE POLICY "notifications_insert" ON public.notifications
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');
  DROP POLICY IF EXISTS "notifications_update" ON public.notifications;
  CREATE POLICY "notifications_update" ON public.notifications
    FOR UPDATE USING (auth.role() = 'authenticated');

  -- volunteers
  ALTER TABLE public.volunteers ENABLE ROW LEVEL SECURITY;
  DROP POLICY IF EXISTS "volunteers_select" ON public.volunteers;
  CREATE POLICY "volunteers_select" ON public.volunteers
    FOR SELECT USING (auth.role() = 'authenticated');
  DROP POLICY IF EXISTS "volunteers_insert" ON public.volunteers;
  CREATE POLICY "volunteers_insert" ON public.volunteers
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');
  DROP POLICY IF EXISTS "volunteers_update" ON public.volunteers;
  CREATE POLICY "volunteers_update" ON public.volunteers
    FOR UPDATE USING (auth.role() = 'authenticated');
  DROP POLICY IF EXISTS "volunteers_delete" ON public.volunteers;
  CREATE POLICY "volunteers_delete" ON public.volunteers
    FOR DELETE USING (auth.role() = 'authenticated');

  -- event_checklist_tasks
  ALTER TABLE public.event_checklist_tasks ENABLE ROW LEVEL SECURITY;
  DROP POLICY IF EXISTS "checklist_tasks_select" ON public.event_checklist_tasks;
  CREATE POLICY "checklist_tasks_select" ON public.event_checklist_tasks
    FOR SELECT USING (auth.role() = 'authenticated');
  DROP POLICY IF EXISTS "checklist_tasks_insert" ON public.event_checklist_tasks;
  CREATE POLICY "checklist_tasks_insert" ON public.event_checklist_tasks
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');
  DROP POLICY IF EXISTS "checklist_tasks_update" ON public.event_checklist_tasks;
  CREATE POLICY "checklist_tasks_update" ON public.event_checklist_tasks
    FOR UPDATE USING (auth.role() = 'authenticated');
  DROP POLICY IF EXISTS "checklist_tasks_delete" ON public.event_checklist_tasks;
  CREATE POLICY "checklist_tasks_delete" ON public.event_checklist_tasks
    FOR DELETE USING (auth.role() = 'authenticated');

EXCEPTION WHEN others THEN NULL;
END $$;
