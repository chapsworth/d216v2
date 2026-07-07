-- ============================================================
-- Migration 014: Master schema alignment
-- Adds ALL columns the app writes that don't yet exist in the
-- live database. Uses ADD COLUMN IF NOT EXISTS so it is 100%
-- safe to re-run. Reload the schema cache at the end.
--
-- Run in: Supabase Dashboard → SQL Editor → New Query → Run
-- ============================================================


-- ── MEMBERS ─────────────────────────────────────────────────
ALTER TABLE public.members
  ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'member',
  ADD COLUMN IF NOT EXISTS phone TEXT,
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS guests_used_this_year INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS updated_date TIMESTAMPTZ DEFAULT NOW();


-- ── EVENTS ──────────────────────────────────────────────────
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS end_date TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS venue_id UUID,
  ADD COLUMN IF NOT EXISTS venue TEXT,
  ADD COLUMN IF NOT EXISTS capacity INTEGER,
  ADD COLUMN IF NOT EXISTS ticket_price NUMERIC(10,2),
  ADD COLUMN IF NOT EXISTS ticket_url TEXT,
  ADD COLUMN IF NOT EXISTS is_featured BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_members_only BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS membership_required BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS eventbrite_event_id TEXT,
  ADD COLUMN IF NOT EXISTS humanitix_event_id TEXT,
  ADD COLUMN IF NOT EXISTS updated_date TIMESTAMPTZ DEFAULT NOW();


-- ── RSVPS ───────────────────────────────────────────────────
-- App writes `source` and `rsvp_date` on every RSVP creation
ALTER TABLE public.rsvps
  ADD COLUMN IF NOT EXISTS source TEXT DEFAULT 'app',
  ADD COLUMN IF NOT EXISTS rsvp_date TIMESTAMPTZ DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS updated_date TIMESTAMPTZ DEFAULT NOW();


-- ── SUBSCRIPTION_PLANS ──────────────────────────────────────
-- App writes `tier` (the tier identifier) and `guest_passes`
ALTER TABLE public.subscription_plans
  ADD COLUMN IF NOT EXISTS tier TEXT,
  ADD COLUMN IF NOT EXISTS guest_passes INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS updated_date TIMESTAMPTZ DEFAULT NOW();


-- ── VENUES ──────────────────────────────────────────────────
-- App writes many extra columns the base schema doesn't have
ALTER TABLE public.venues
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS state TEXT,
  ADD COLUMN IF NOT EXISTS zip_code TEXT,
  ADD COLUMN IF NOT EXISTS contact_info TEXT,
  ADD COLUMN IF NOT EXISTS contact_email TEXT,
  ADD COLUMN IF NOT EXISTS phone TEXT,
  ADD COLUMN IF NOT EXISTS website TEXT,
  ADD COLUMN IF NOT EXISTS parking_info TEXT,
  ADD COLUMN IF NOT EXISTS accessibility_info TEXT,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS updated_date TIMESTAMPTZ DEFAULT NOW();


-- ── USERS ───────────────────────────────────────────────────
-- Ensure the role CHECK constraint matches all used values
-- (admin/manager/volunteer/member). The mobile app also writes
-- 'user' from old data – add it gracefully without breaking constraint.
ALTER TABLE public.users
  DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE public.users
  ADD CONSTRAINT users_role_check
    CHECK (role IN ('admin', 'manager', 'volunteer', 'member', 'user'));


-- ── Reload PostgREST schema cache ───────────────────────────
-- This fixes the "Could not find column X in schema cache" errors.
NOTIFY pgrst, 'reload schema';
