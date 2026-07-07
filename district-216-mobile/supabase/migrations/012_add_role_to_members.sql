-- Migration 012: Add role column to members table
-- The members table was missing a 'role' column that the app expects.
-- Role for auth/permissions lives in users; members.role is for display & filtering.

ALTER TABLE public.members
  ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'member';

-- Pre-populate role values from users table where email matches
UPDATE public.members m
SET role = u.role
FROM public.users u
WHERE m.user_email = u.email
  AND u.role IS NOT NULL
  AND u.role != 'user';

-- Refresh schema cache
NOTIFY pgrst, 'reload schema';
