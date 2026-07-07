-- Migration 013: Add all possibly-missing columns + reload schema cache
-- Run this in: Supabase Dashboard → SQL Editor → New Query → Run
-- Uses IF NOT EXISTS so it is safe to run even if columns already exist.

-- ── MEMBERS: add role column ─────────────────────────────────
ALTER TABLE public.members
  ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'member',
  ADD COLUMN IF NOT EXISTS phone TEXT,
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS user_id UUID;

-- ── EVENTS: add all app-expected columns ─────────────────────
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS end_date TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS venue_id UUID,
  ADD COLUMN IF NOT EXISTS venue TEXT,
  ADD COLUMN IF NOT EXISTS capacity INTEGER,
  ADD COLUMN IF NOT EXISTS ticket_price NUMERIC(10,2),
  ADD COLUMN IF NOT EXISTS ticket_url TEXT,
  ADD COLUMN IF NOT EXISTS is_featured BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_members_only BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS eventbrite_event_id TEXT,
  ADD COLUMN IF NOT EXISTS humanitix_event_id TEXT,
  ADD COLUMN IF NOT EXISTS updated_date TIMESTAMPTZ DEFAULT NOW();

-- ── Reload PostgREST schema cache (fixes "not found in cache" errors) ──
NOTIFY pgrst, 'reload schema';
