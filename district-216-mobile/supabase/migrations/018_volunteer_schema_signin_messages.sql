-- ============================================================
-- 018: volunteer_shifts schema fix, volunteer_id, sign_ins, staff_messages
-- Applied: 2026-06-21
-- ============================================================

-- ──────────────────────────────────────────────────────────────
-- 1. volunteer_shifts: add missing columns
-- ──────────────────────────────────────────────────────────────
ALTER TABLE public.volunteer_shifts
  ADD COLUMN IF NOT EXISTS name text,
  ADD COLUMN IF NOT EXISTS date date,
  ADD COLUMN IF NOT EXISTS notes text,
  ADD COLUMN IF NOT EXISTS role_name text;

-- Change start_time / end_time from timestamptz → text
DO $$
BEGIN
  IF (SELECT data_type FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'volunteer_shifts' AND column_name = 'start_time')
     = 'timestamp with time zone' THEN
    ALTER TABLE public.volunteer_shifts
      ALTER COLUMN start_time TYPE text USING
        CASE WHEN start_time IS NOT NULL
             THEN to_char(start_time AT TIME ZONE 'UTC', 'HH24:MI')
             ELSE NULL END;
  END IF;
  IF (SELECT data_type FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'volunteer_shifts' AND column_name = 'end_time')
     = 'timestamp with time zone' THEN
    ALTER TABLE public.volunteer_shifts
      ALTER COLUMN end_time TYPE text USING
        CASE WHEN end_time IS NOT NULL
             THEN to_char(end_time AT TIME ZONE 'UTC', 'HH24:MI')
             ELSE NULL END;
  END IF;
END $$;

-- ──────────────────────────────────────────────────────────────
-- 2. volunteer_assignments: add volunteer_id
-- ──────────────────────────────────────────────────────────────
ALTER TABLE public.volunteer_assignments
  ADD COLUMN IF NOT EXISTS volunteer_id uuid REFERENCES public.members(id) ON DELETE SET NULL;

-- ──────────────────────────────────────────────────────────────
-- 3. Fix is_staff() to include volunteers
-- ──────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN AS $$
  SELECT COALESCE((public.get_user_role() IN ('admin', 'manager', 'volunteer')), false);
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- ──────────────────────────────────────────────────────────────
-- 4. Create sign_ins table (if not exists)
-- ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.sign_ins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid REFERENCES public.events(id) ON DELETE SET NULL,
  member_id uuid REFERENCES public.members(id) ON DELETE SET NULL,
  name text NOT NULL,
  email text,
  sign_in_type text NOT NULL DEFAULT 'member',
  source text DEFAULT 'manual',
  checked_in_by text,  -- staff email/name (text, not uuid)
  notes text,
  guest_of_member_id uuid REFERENCES public.members(id) ON DELETE SET NULL,
  checked_in_at timestamptz DEFAULT now()
);

-- Fix checked_in_by if it was uuid (drop FK + old policies first)
ALTER TABLE public.sign_ins DROP CONSTRAINT IF EXISTS sign_ins_checked_in_by_fkey;
DROP POLICY IF EXISTS sign_ins_delete ON public.sign_ins;
DROP POLICY IF EXISTS sign_ins_select ON public.sign_ins;
DROP POLICY IF EXISTS sign_ins_insert ON public.sign_ins;

DO $$
BEGIN
  IF (SELECT data_type FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'sign_ins' AND column_name = 'checked_in_by')
     = 'uuid' THEN
    ALTER TABLE public.sign_ins ALTER COLUMN checked_in_by TYPE text USING checked_in_by::text;
  END IF;
END $$;

ALTER TABLE public.sign_ins ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sign_ins_staff_all ON public.sign_ins;
DROP POLICY IF EXISTS sign_ins_self_read ON public.sign_ins;

CREATE POLICY sign_ins_staff_all ON public.sign_ins
  FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY sign_ins_self_read ON public.sign_ins
  FOR SELECT TO authenticated USING (email = (auth.jwt()->>'email'));

-- ──────────────────────────────────────────────────────────────
-- 5. Create staff_messages table
-- ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.staff_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel text NOT NULL DEFAULT 'general',
  content text NOT NULL,
  author_name text,
  author_email text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.staff_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS staff_messages_staff_all ON public.staff_messages;

CREATE POLICY staff_messages_staff_all ON public.staff_messages
  FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

-- ──────────────────────────────────────────────────────────────
-- 6. Reload PostgREST schema cache
-- ──────────────────────────────────────────────────────────────
NOTIFY pgrst, 'reload schema';
