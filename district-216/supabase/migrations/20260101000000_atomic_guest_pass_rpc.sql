-- Atomic guest-pass tracking
--
-- Replaces the previous read-then-write pattern in JS, which had a race
-- condition: two staff users checking in guests for the same member at the
-- same time could each read e.g. used=5 and write 6, allowing the member to
-- exceed their tier's annual limit.
--
-- These functions perform the limit check and increment in a single
-- transaction with row-level locking, so concurrent calls are serialised.

-- Tier -> allowed guests per year. Keep in sync with src/lib/membership.js
-- and src/lib/membership.ts.
CREATE OR REPLACE FUNCTION public._guest_limit_for_tier(tier TEXT)
RETURNS INTEGER
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE lower(coalesce(tier, ''))
    WHEN 'online'   THEN 0
    WHEN 'tdh'      THEN 6
    WHEN 'marquee'  THEN 8
    WHEN 'business' THEN 12
    ELSE 0
  END;
$$;

-- Increment the guest counter atomically. Throws if it would exceed the
-- tier's limit.
CREATE OR REPLACE FUNCTION public.increment_guests_used(p_member_id UUID)
RETURNS public.members
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  m public.members;
  limit_val INTEGER;
BEGIN
  -- Lock the row so concurrent callers serialise on this member.
  SELECT * INTO m FROM public.members WHERE id = p_member_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Member not found' USING ERRCODE = 'P0002';
  END IF;

  limit_val := public._guest_limit_for_tier(m.membership_tier);
  IF coalesce(m.guests_used_this_year, 0) >= limit_val THEN
    RAISE EXCEPTION 'Guest limit reached (%/% for % tier)',
      coalesce(m.guests_used_this_year, 0), limit_val, m.membership_tier
      USING ERRCODE = 'check_violation';
  END IF;

  UPDATE public.members
    SET guests_used_this_year = coalesce(guests_used_this_year, 0) + 1
    WHERE id = p_member_id
    RETURNING * INTO m;

  RETURN m;
END;
$$;

-- Decrement the guest counter atomically (clamped at 0).
CREATE OR REPLACE FUNCTION public.decrement_guests_used(p_member_id UUID)
RETURNS public.members
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  m public.members;
BEGIN
  SELECT * INTO m FROM public.members WHERE id = p_member_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Member not found' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.members
    SET guests_used_this_year = GREATEST(0, coalesce(guests_used_this_year, 0) - 1)
    WHERE id = p_member_id
    RETURNING * INTO m;

  RETURN m;
END;
$$;

GRANT EXECUTE ON FUNCTION public.increment_guests_used(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.decrement_guests_used(UUID) TO authenticated, service_role;
