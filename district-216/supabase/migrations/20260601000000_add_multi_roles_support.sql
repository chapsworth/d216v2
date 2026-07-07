-- Add multi-role support to members table
-- Adds a `roles` JSONB column that can store multiple roles per member
-- Backward compatible: existing single `role` values can coexist initially

ALTER TABLE public.members
ADD COLUMN roles JSONB DEFAULT '["member"]'::jsonb;

-- Populate roles from existing role column for existing records
UPDATE public.members
SET roles = CASE
  WHEN role IS NOT NULL THEN jsonb_build_array(role)
  ELSE '["member"]'::jsonb
END
WHERE roles = '["member"]'::jsonb;

-- Create index for role queries
CREATE INDEX idx_members_roles ON public.members USING GIN (roles);

-- Helper function to check if a member has a specific role
CREATE OR REPLACE FUNCTION public.member_has_role(p_member_id UUID, p_role TEXT)
RETURNS BOOLEAN AS $$
  SELECT COALESCE(roles ? p_role, false)
  FROM public.members
  WHERE id = p_member_id;
$$ LANGUAGE sql STABLE;

-- Helper function to add a role to a member (idempotent)
CREATE OR REPLACE FUNCTION public.member_add_role(p_member_id UUID, p_role TEXT)
RETURNS JSONB AS $$
DECLARE
  v_roles JSONB;
BEGIN
  SELECT roles INTO v_roles FROM public.members WHERE id = p_member_id FOR UPDATE;
  IF v_roles ? p_role THEN
    RETURN v_roles;
  END IF;
  v_roles := v_roles || jsonb_build_array(p_role);
  UPDATE public.members SET roles = v_roles WHERE id = p_member_id;
  RETURN v_roles;
END;
$$ LANGUAGE plpgsql;

-- Helper function to remove a role from a member
CREATE OR REPLACE FUNCTION public.member_remove_role(p_member_id UUID, p_role TEXT)
RETURNS JSONB AS $$
DECLARE
  v_roles JSONB;
BEGIN
  SELECT roles INTO v_roles FROM public.members WHERE id = p_member_id FOR UPDATE;
  v_roles := v_roles - (SELECT jsonb_array_elements_text(v_roles) 
                        WHERE jsonb_array_elements_text(v_roles) = p_role);
  UPDATE public.members SET roles = v_roles WHERE id = p_member_id;
  RETURN v_roles;
END;
$$ LANGUAGE plpgsql;
