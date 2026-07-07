-- ============================================================
-- Quick-fix: Add missing columns the mobile app needs
-- Run in Supabase SQL Editor (Dashboard → SQL Editor → New Query)
-- Safe to run multiple times (IF NOT EXISTS)
-- ============================================================

-- ── EVENTS: missing columns ──
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS end_date TIMESTAMPTZ;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS ticket_price NUMERIC(10,2);
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS ticket_url TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS is_featured BOOLEAN DEFAULT false;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS is_members_only BOOLEAN DEFAULT false;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS is_tonight_list BOOLEAN DEFAULT false;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS capacity INTEGER;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS venue_id UUID;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS eventbrite_event_id TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS humanitix_event_id TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS image_url TEXT;

-- ── MEMBERS: missing columns ──
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'member';
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS guests_remaining INTEGER DEFAULT 0;
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS guests_used_this_year INTEGER DEFAULT 0;
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS annual_guest_allowance INTEGER DEFAULT 0;

-- ── COMPS: ensure table and columns exist ──
CREATE TABLE IF NOT EXISTS public.comps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT NOT NULL,
  name TEXT,
  email TEXT,
  phone TEXT,
  role TEXT,
  notes TEXT,
  status TEXT DEFAULT 'pending',
  check_in_time TIMESTAMPTZ,
  approved_by TEXT,
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);

-- ── GUEST_ENTRIES: ensure table exists ──
CREATE TABLE IF NOT EXISTS public.guest_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT NOT NULL,
  member_email TEXT NOT NULL,
  member_name TEXT NOT NULL,
  guest_name TEXT NOT NULL,
  check_in_time TIMESTAMPTZ,
  status TEXT DEFAULT 'pending',
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);

-- ── EVENT_CHECK_INS: ensure check_in_method allows 'manual' and 'qr' ──
-- Drop the old constraint if it exists and re-add with more options
DO $$
BEGIN
  ALTER TABLE public.event_check_ins DROP CONSTRAINT IF EXISTS event_check_ins_check_in_method_check;
  ALTER TABLE public.event_check_ins ADD CONSTRAINT event_check_ins_check_in_method_check
    CHECK (check_in_method IN ('qr_code','qr','manual','kiosk','mobile_app','pin'));
EXCEPTION WHEN others THEN
  NULL; -- ignore if constraint doesn't exist
END $$;

-- ── RLS: Allow authenticated users to read/write key tables ──
-- (Safe to run even if policies already exist)
DO $$
BEGIN
  -- events: anyone can read, authenticated can insert/update
  DROP POLICY IF EXISTS "events_select" ON public.events;
  CREATE POLICY "events_select" ON public.events FOR SELECT USING (true);
  DROP POLICY IF EXISTS "events_insert" ON public.events;
  CREATE POLICY "events_insert" ON public.events FOR INSERT WITH CHECK (auth.role() = 'authenticated');
  DROP POLICY IF EXISTS "events_update" ON public.events;
  CREATE POLICY "events_update" ON public.events FOR UPDATE USING (auth.role() = 'authenticated');

  -- members: authenticated can read/write
  DROP POLICY IF EXISTS "members_select" ON public.members;
  CREATE POLICY "members_select" ON public.members FOR SELECT USING (auth.role() = 'authenticated');
  DROP POLICY IF EXISTS "members_insert" ON public.members;
  CREATE POLICY "members_insert" ON public.members FOR INSERT WITH CHECK (auth.role() = 'authenticated');
  DROP POLICY IF EXISTS "members_update" ON public.members;
  CREATE POLICY "members_update" ON public.members FOR UPDATE USING (auth.role() = 'authenticated');

  -- event_check_ins
  DROP POLICY IF EXISTS "event_check_ins_select" ON public.event_check_ins;
  CREATE POLICY "event_check_ins_select" ON public.event_check_ins FOR SELECT USING (auth.role() = 'authenticated');
  DROP POLICY IF EXISTS "event_check_ins_insert" ON public.event_check_ins;
  CREATE POLICY "event_check_ins_insert" ON public.event_check_ins FOR INSERT WITH CHECK (auth.role() = 'authenticated');

  -- comps
  ALTER TABLE public.comps ENABLE ROW LEVEL SECURITY;
  DROP POLICY IF EXISTS "comps_select" ON public.comps;
  CREATE POLICY "comps_select" ON public.comps FOR SELECT USING (auth.role() = 'authenticated');
  DROP POLICY IF EXISTS "comps_insert" ON public.comps;
  CREATE POLICY "comps_insert" ON public.comps FOR INSERT WITH CHECK (auth.role() = 'authenticated');
  DROP POLICY IF EXISTS "comps_update" ON public.comps;
  CREATE POLICY "comps_update" ON public.comps FOR UPDATE USING (auth.role() = 'authenticated');

  -- guest_entries
  ALTER TABLE public.guest_entries ENABLE ROW LEVEL SECURITY;
  DROP POLICY IF EXISTS "guest_entries_select" ON public.guest_entries;
  CREATE POLICY "guest_entries_select" ON public.guest_entries FOR SELECT USING (auth.role() = 'authenticated');
  DROP POLICY IF EXISTS "guest_entries_insert" ON public.guest_entries;
  CREATE POLICY "guest_entries_insert" ON public.guest_entries FOR INSERT WITH CHECK (auth.role() = 'authenticated');

  -- rsvps
  DROP POLICY IF EXISTS "rsvps_select" ON public.rsvps;
  CREATE POLICY "rsvps_select" ON public.rsvps FOR SELECT USING (auth.role() = 'authenticated');
  DROP POLICY IF EXISTS "rsvps_insert" ON public.rsvps;
  CREATE POLICY "rsvps_insert" ON public.rsvps FOR INSERT WITH CHECK (auth.role() = 'authenticated');

  -- volunteers
  DROP POLICY IF EXISTS "volunteers_select" ON public.volunteers;
  CREATE POLICY "volunteers_select" ON public.volunteers FOR SELECT USING (auth.role() = 'authenticated');
  DROP POLICY IF EXISTS "volunteers_update" ON public.volunteers;
  CREATE POLICY "volunteers_update" ON public.volunteers FOR UPDATE USING (auth.role() = 'authenticated');

  -- vendor_check_ins
  DROP POLICY IF EXISTS "vendor_check_ins_select" ON public.vendor_check_ins;
  CREATE POLICY "vendor_check_ins_select" ON public.vendor_check_ins FOR SELECT USING (auth.role() = 'authenticated');
  DROP POLICY IF EXISTS "vendor_check_ins_update" ON public.vendor_check_ins;
  CREATE POLICY "vendor_check_ins_update" ON public.vendor_check_ins FOR UPDATE USING (auth.role() = 'authenticated');
END $$;

-- ── Refresh PostgREST schema cache ──
NOTIFY pgrst, 'reload schema';
