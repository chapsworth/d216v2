-- Add check-out tracking to event_check_ins
-- Check-ins auto-expire when event ends (end_date or 11:59 PM same day)

-- 1. Add checked_out_at column to know when a check-in expired
ALTER TABLE public.event_check_ins
  ADD COLUMN IF NOT EXISTS checked_out_at TIMESTAMPTZ;

-- 2. Create function to auto-expire check-ins for ended events
--    Runs via pg_cron or supabase scheduled function
CREATE OR REPLACE FUNCTION public.expire_event_check_ins()
RETURNS INTEGER AS $$
DECLARE
  expired_count INTEGER;
BEGIN
  -- Mark check-ins as expired for events that have ended
  -- Uses event end_date if set, otherwise 11:59 PM on event date
  WITH ended_events AS (
    SELECT e.id::text AS event_id,
           COALESCE(
             e.end_date,
             (e.date AT TIME ZONE 'America/Chicago')::date + INTERVAL '23 hours 59 minutes'
           ) AS effective_end
    FROM public.events e
    WHERE e.date IS NOT NULL
  )
  UPDATE public.event_check_ins ci
  SET checked_out_at = ee.effective_end
  FROM ended_events ee
  WHERE ci.event_id = ee.event_id
    AND ci.checked_out_at IS NULL
    AND NOW() > ee.effective_end;

  GET DIAGNOSTICS expired_count = ROW_COUNT;

  -- Also reset is_tonight_list for events that have ended
  UPDATE public.events
  SET is_tonight_list = FALSE
  WHERE is_tonight_list = TRUE
    AND date IS NOT NULL
    AND NOW() > COALESCE(
      end_date,
      (date AT TIME ZONE 'America/Chicago')::date + INTERVAL '23 hours 59 minutes'
    );

  RETURN expired_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Create a view for "active" check-ins (not yet expired)
CREATE OR REPLACE VIEW public.active_event_check_ins AS
SELECT ci.*
FROM public.event_check_ins ci
WHERE ci.checked_out_at IS NULL;

-- 4. Grant access
GRANT SELECT ON public.active_event_check_ins TO authenticated;
GRANT EXECUTE ON FUNCTION public.expire_event_check_ins() TO authenticated;
