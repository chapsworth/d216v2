-- Admin audit log
--
-- Append-only history of admin/manager actions: role changes, tier changes,
-- comps issued, guests added, manual check-ins, profile edits. Used to
-- investigate "who did what" and surfaces in the new MemberProfile audit tab.

CREATE TABLE IF NOT EXISTS public.admin_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_email TEXT,
  actor_role  TEXT,
  action      TEXT NOT NULL,
  target_type TEXT,
  target_id   TEXT,
  target_email TEXT,
  before_data JSONB,
  after_data  JSONB,
  notes       TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_target_email
  ON public.admin_audit_log (lower(target_email), created_date DESC);

CREATE INDEX IF NOT EXISTS idx_admin_audit_actor
  ON public.admin_audit_log (lower(actor_email), created_date DESC);

ALTER TABLE public.admin_audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS audit_log_staff_read ON public.admin_audit_log;
CREATE POLICY audit_log_staff_read ON public.admin_audit_log
  FOR SELECT USING (public.is_staff());

DROP POLICY IF EXISTS audit_log_staff_insert ON public.admin_audit_log;
CREATE POLICY audit_log_staff_insert ON public.admin_audit_log
  FOR INSERT WITH CHECK (public.is_staff());

GRANT SELECT, INSERT ON public.admin_audit_log TO authenticated, service_role;

-- Helper RPC: write an audit row server-side. SECURITY DEFINER so RLS doesn't
-- block it when called from edge functions on behalf of staff.
CREATE OR REPLACE FUNCTION public.log_admin_action(
  p_action TEXT,
  p_target_type TEXT DEFAULT NULL,
  p_target_id TEXT DEFAULT NULL,
  p_target_email TEXT DEFAULT NULL,
  p_before JSONB DEFAULT NULL,
  p_after JSONB DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_actor_email TEXT;
  v_actor_role TEXT;
  v_id UUID;
BEGIN
  SELECT u.email, u.role
    INTO v_actor_email, v_actor_role
    FROM public.users u
    WHERE u.id = auth.uid();

  INSERT INTO public.admin_audit_log
    (actor_email, actor_role, action, target_type, target_id, target_email, before_data, after_data, notes)
  VALUES
    (v_actor_email, v_actor_role, p_action, p_target_type, p_target_id, lower(p_target_email), p_before, p_after, p_notes)
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.log_admin_action(TEXT, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT)
  TO authenticated, service_role;

-- Wire the existing role RPC to log to the audit table.
CREATE OR REPLACE FUNCTION public.admin_set_user_role(p_email TEXT, p_role TEXT)
RETURNS VOID AS $$
DECLARE
  v_email TEXT := lower(p_email);
  v_old_role TEXT;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only admins can change roles' USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF p_role NOT IN ('admin','manager','volunteer','member') THEN
    RAISE EXCEPTION 'Invalid role: %', p_role USING ERRCODE = 'check_violation';
  END IF;

  SELECT role INTO v_old_role FROM public.users WHERE lower(email) = v_email LIMIT 1;

  UPDATE public.users
  SET role = p_role
  WHERE lower(email) = v_email;

  UPDATE public.members
  SET role = p_role
  WHERE lower(COALESCE(email, created_by)) = v_email;

  PERFORM public.log_admin_action(
    'role_change',
    'member',
    NULL,
    v_email,
    jsonb_build_object('role', v_old_role),
    jsonb_build_object('role', p_role),
    NULL
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
