-- Add JSONB column to capture full Circle.so profile payload + quick-access fields.
-- Stores everything we don't already have a dedicated column for.

ALTER TABLE public.members
  ADD COLUMN IF NOT EXISTS circle_profile JSONB;

CREATE INDEX IF NOT EXISTS idx_members_circle_profile_gin
  ON public.members USING GIN (circle_profile);

-- Helpful expression index for frequent lookups (last_seen_at)
CREATE INDEX IF NOT EXISTS idx_members_circle_last_seen
  ON public.members ((circle_profile->>'last_seen_at'));
