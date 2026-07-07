-- Atomic comp-ticket tracking
--
-- Mirrors the guest-pass design: per-tier annual allowances stored in
-- members.comps_used_this_year, with race-safe increment/decrement RPCs.
-- The yearly reset is handled by the same scheduled job that resets
-- guests_used_this_year.

ALTER TABLE public.members
  ADD COLUMN IF NOT EXISTS comps_used_this_year INTEGER DEFAULT 0;

-- Tier -> allowed comps per year. Keep in sync with COMP_LIMITS in
-- src/lib/membership.js and src/lib/membership.ts.
CREATE OR REPLACE FUNCTION public._comp_limit_for_tier(tier TEXT)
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

-- Increment the comp counter atomically. Throws if it would exceed the
-- tier's annual limit.
CREATE OR REPLACE FUNCTION public.increment_comps_used(p_member_id UUID)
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

  limit_val := public._comp_limit_for_tier(m.membership_tier);
  IF coalesce(m.comps_used_this_year, 0) >= limit_val THEN
    RAISE EXCEPTION 'Comp limit reached (%/% for % tier)',
      coalesce(m.comps_used_this_year, 0), limit_val, m.membership_tier
      USING ERRCODE = 'check_violation';
  END IF;

  UPDATE public.members
    SET comps_used_this_year = coalesce(comps_used_this_year, 0) + 1
    WHERE id = p_member_id
    RETURNING * INTO m;

  RETURN m;
END;
$$;

-- Decrement the comp counter atomically (clamped at 0).
CREATE OR REPLACE FUNCTION public.decrement_comps_used(p_member_id UUID)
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
    SET comps_used_this_year = GREATEST(0, coalesce(comps_used_this_year, 0) - 1)
    WHERE id = p_member_id
    RETURNING * INTO m;

  RETURN m;
END;
$$;

GRANT EXECUTE ON FUNCTION public.increment_comps_used(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.decrement_comps_used(UUID) TO authenticated, service_role;

-- Annual reset for both guests and comps. Idempotent — safe to run any time;
-- only resets rows whose last_yearly_reset is in a previous calendar year.
ALTER TABLE public.members
  ADD COLUMN IF NOT EXISTS last_yearly_reset TIMESTAMPTZ;

CREATE OR REPLACE FUNCTION public.reset_annual_member_counters()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  reset_count INTEGER;
BEGIN
  UPDATE public.members
    SET guests_used_this_year = 0,
        comps_used_this_year = 0,
        last_yearly_reset = NOW()
    WHERE last_yearly_reset IS NULL
       OR date_trunc('year', last_yearly_reset) < date_trunc('year', NOW());
  GET DIAGNOSTICS reset_count = ROW_COUNT;
  RETURN reset_count;
END;
$$;

GRANT EXECUTE ON FUNCTION public.reset_annual_member_counters() TO service_role;
