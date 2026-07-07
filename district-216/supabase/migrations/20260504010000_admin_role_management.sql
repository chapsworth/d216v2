-- Admin role management
--
-- Problem this fixes:
--   * The web UI updated `members.role` but RLS / `is_staff()` / `is_admin()` read
--     `public.users.role`. The two tables drifted, so admins promoted in the UI
--     got "permission denied" because their `users.role` was still 'member'.
--   * RLS on `public.users` only allows users to update their own row, so the
--     UI couldn't write the role to `users` even with an `admin_all` policy in
--     place — admins still had to satisfy the `is_admin()` check, which itself
--     reads `users.role`. A clean SECURITY DEFINER RPC sidesteps the chicken-
--     and-egg.
--
-- This migration:
--   1. Backfills `users.role` from `members.role` so existing admin/manager/
--      volunteer assignments take effect immediately.
--   2. Forces the hardcoded super-admin (chapsworth@gmail.com) to admin in
--      both tables.
--   3. Adds `admin_set_user_role(p_email, p_role)` — the single supported way
--      to change a role from the app. Verifies the caller is an admin, then
--      writes to both `users` (matched by email) and `members` (matched by
--      email or created_by).

-- 1. Backfill users.role from members.role.
UPDATE public.users u
SET role = m.role
FROM public.members m
WHERE
  m.role IS NOT NULL
  AND m.role <> 'member'
  AND lower(u.email) = lower(COALESCE(m.email, m.created_by))
  AND COALESCE(u.role, 'member') <> m.role;

-- 2. Force super-admin on the hardcoded super-admin email.
UPDATE public.users
SET role = 'admin'
WHERE lower(email) = 'chapsworth@gmail.com'
  AND COALESCE(role, '') <> 'admin';

INSERT INTO public.members (email, created_by, name, role, membership_tier)
SELECT u.email, u.email, COALESCE(u.full_name, u.email), 'admin', 'business'
FROM public.users u
WHERE lower(u.email) = 'chapsworth@gmail.com'
  AND NOT EXISTS (
    SELECT 1 FROM public.members m
    WHERE lower(COALESCE(m.email, m.created_by)) = 'chapsworth@gmail.com'
  );

UPDATE public.members
SET role = 'admin'
WHERE lower(COALESCE(email, created_by)) = 'chapsworth@gmail.com'
  AND COALESCE(role, '') <> 'admin';

-- 3. SECURITY DEFINER RPC that updates both tables atomically.
CREATE OR REPLACE FUNCTION public.admin_set_user_role(p_email TEXT, p_role TEXT)
RETURNS VOID AS $$
DECLARE
  v_email TEXT := lower(p_email);
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only admins can change roles' USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF p_role NOT IN ('admin','manager','volunteer','member') THEN
    RAISE EXCEPTION 'Invalid role: %', p_role USING ERRCODE = 'check_violation';
  END IF;

  -- Update users.role (used by is_admin / is_staff / RLS).
  UPDATE public.users
  SET role = p_role
  WHERE lower(email) = v_email;

  -- Mirror to members.role so the app UI stays in sync.
  UPDATE public.members
  SET role = p_role
  WHERE lower(COALESCE(email, created_by)) = v_email;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

REVOKE ALL ON FUNCTION public.admin_set_user_role(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_user_role(TEXT, TEXT) TO authenticated, service_role;
