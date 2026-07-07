-- Admin override for guest/comp pass tier limits.
--
-- Adds an optional p_force BOOLEAN argument to the increment RPCs. When TRUE,
-- the tier-limit check is skipped (admins can issue unlimited passes). The
-- per-member counter is still incremented so reporting stays accurate.
--
-- Existing callers that pass only p_member_id continue to work unchanged
-- because the new parameter defaults to FALSE.
--
-- NOTE: Authorization is enforced in the frontend (only isAdmin(user) passes
-- p_force=true). This is acceptable for a staff-only app where every signed-in
-- user is already trusted; tighten with a JWT role check later if needed.

DROP FUNCTION IF EXISTS public.increment_guests_used(UUID);
DROP FUNCTION IF EXISTS public.increment_comps_used(UUID);

CREATE OR REPLACE FUNCTION public.increment_guests_used(
  p_member_id UUID,
  p_force BOOLEAN DEFAULT FALSE
)
RETURNS public.members
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  m public.members;
  limit_val INTEGER;
BEGIN
  SELECT * INTO m FROM public.members WHERE id = p_member_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Member not found' USING ERRCODE = 'P0002';
  END IF;

  IF NOT p_force THEN
    limit_val := public._guest_limit_for_tier(m.membership_tier);
    IF coalesce(m.guests_used_this_year, 0) >= limit_val THEN
      RAISE EXCEPTION 'Guest limit reached (%/% for % tier)',
        coalesce(m.guests_used_this_year, 0), limit_val, m.membership_tier
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  UPDATE public.members
    SET guests_used_this_year = coalesce(guests_used_this_year, 0) + 1
    WHERE id = p_member_id
    RETURNING * INTO m;

  RETURN m;
END;
$$;

CREATE OR REPLACE FUNCTION public.increment_comps_used(
  p_member_id UUID,
  p_force BOOLEAN DEFAULT FALSE
)
RETURNS public.members
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  m public.members;
  limit_val INTEGER;
BEGIN
  SELECT * INTO m FROM public.members WHERE id = p_member_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Member not found' USING ERRCODE = 'P0002';
  END IF;

  IF NOT p_force THEN
    limit_val := public._comp_limit_for_tier(m.membership_tier);
    IF coalesce(m.comps_used_this_year, 0) >= limit_val THEN
      RAISE EXCEPTION 'Comp limit reached (%/% for % tier)',
        coalesce(m.comps_used_this_year, 0), limit_val, m.membership_tier
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  UPDATE public.members
    SET comps_used_this_year = coalesce(comps_used_this_year, 0) + 1
    WHERE id = p_member_id
    RETURNING * INTO m;

  RETURN m;
END;
$$;

GRANT EXECUTE ON FUNCTION public.increment_guests_used(UUID, BOOLEAN) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.increment_comps_used(UUID, BOOLEAN) TO authenticated, service_role;
