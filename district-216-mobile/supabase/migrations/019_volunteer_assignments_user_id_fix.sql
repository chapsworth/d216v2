-- Defensive fix for: "record 'new' has no field 'user_id'" when creating a
-- volunteer_assignments row from the mobile app.
--
-- This error means a trigger exists on volunteer_assignments in the live
-- database that references NEW.user_id, but that trigger was never captured
-- in this migrations folder (likely added by hand in the Supabase dashboard,
-- possibly a generic audit-log trigger copied from another table). Rather
-- than guess at and drop an untracked trigger, we make the table satisfy it:
-- add a nullable user_id column so any such trigger has the field it expects.
--
-- If you have dashboard access, it's worth also running:
--   SELECT tgname, pg_get_triggerdef(oid) FROM pg_trigger WHERE tgrelid = 'volunteer_assignments'::regclass;
-- to find and review the untracked trigger directly.

ALTER TABLE volunteer_assignments
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id);

COMMENT ON COLUMN volunteer_assignments.user_id IS
  'Mirrors members.user_id for the assigned volunteer. Populated best-effort by the app; nullable because not every member row has a linked auth user.';
