-- Comprehensive analytics layer.
--
-- Adds:
--   1. sync_logs            — append-only history of integration sync runs
--   2. log_sync_run RPC     — callable from edge functions and UI
--   3. comps_history        — view denormalising comps + member tier
--   4. guests_history       — view denormalising guest_entries + member tier
--   5. membership_summary   — current active members by tier
--   6. subscription_revenue — per-tier monthly billed amounts
--   7. volunteer_summary    — per-shift fill rate, completion, no-shows
--   8. integration_health   — last successful run + last failure per source

-- ---------------------------------------------------------------
-- 1. sync_logs
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sync_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source TEXT NOT NULL,                       -- 'circle' | 'wordpress' | 'eventbrite' | 'humanitix' | 'cron-tickets' | 'cron-circle'
  trigger TEXT NOT NULL DEFAULT 'manual',     -- 'manual' | 'cron' | 'webhook'
  status TEXT NOT NULL CHECK (status IN ('success','partial','failure','running')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ,
  duration_ms INTEGER,
  records_seen INTEGER,
  records_created INTEGER,
  records_updated INTEGER,
  records_failed INTEGER,
  error TEXT,                                 -- stack/message on failure
  details JSONB,                              -- arbitrary payload (counts per entity, sample IDs)
  initiated_by TEXT,                          -- email of user who triggered it (null for cron)
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sync_logs_source_started
  ON public.sync_logs (source, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_sync_logs_status_started
  ON public.sync_logs (status, started_at DESC);

ALTER TABLE public.sync_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sync_logs_read_staff" ON public.sync_logs;
CREATE POLICY "sync_logs_read_staff" ON public.sync_logs
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.email = (auth.jwt() ->> 'email')
        AND u.role IN ('admin','manager')
    )
  );

DROP POLICY IF EXISTS "sync_logs_insert_service" ON public.sync_logs;
CREATE POLICY "sync_logs_insert_service" ON public.sync_logs
  FOR INSERT TO authenticated, service_role
  WITH CHECK (true);

-- ---------------------------------------------------------------
-- 2. log_sync_run RPC — convenience helper for callers
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.log_sync_run(
  p_source TEXT,
  p_status TEXT,
  p_trigger TEXT DEFAULT 'manual',
  p_duration_ms INTEGER DEFAULT NULL,
  p_records_seen INTEGER DEFAULT NULL,
  p_records_created INTEGER DEFAULT NULL,
  p_records_updated INTEGER DEFAULT NULL,
  p_records_failed INTEGER DEFAULT NULL,
  p_error TEXT DEFAULT NULL,
  p_details JSONB DEFAULT NULL,
  p_initiated_by TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  new_id UUID;
BEGIN
  INSERT INTO public.sync_logs (
    source, status, trigger, finished_at, duration_ms,
    records_seen, records_created, records_updated, records_failed,
    error, details, initiated_by
  )
  VALUES (
    p_source, p_status, p_trigger, NOW(), p_duration_ms,
    p_records_seen, p_records_created, p_records_updated, p_records_failed,
    p_error, p_details, p_initiated_by
  )
  RETURNING id INTO new_id;
  RETURN new_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.log_sync_run(
  TEXT, TEXT, TEXT, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER,
  TEXT, JSONB, TEXT
) TO authenticated, service_role;

-- ---------------------------------------------------------------
-- 3. comps_history view
-- ---------------------------------------------------------------
CREATE OR REPLACE VIEW public.comps_history AS
SELECT
  c.id,
  c.event_id,
  e.title AS event_title,
  e.date AS event_date,
  c.name AS recipient_name,
  c.email AS recipient_email,
  c.role AS reason,
  c.status,
  c.check_in_time,
  c.approved_by,
  c.created_date,
  -- Best-effort sponsor lookup: notes start with "Comp of <name>" when sponsored
  CASE
    WHEN c.notes ILIKE 'Comp of %' THEN regexp_replace(c.notes, '^Comp of ([^(]+).*$', '\1')
    WHEN c.notes ILIKE 'Issued by admin%' THEN 'admin (no sponsor)'
    ELSE NULL
  END AS sponsor_label,
  m.id AS sponsor_member_id,
  m.membership_tier AS sponsor_tier
FROM public.comps c
LEFT JOIN public.events e ON e.id::text = c.event_id
LEFT JOIN public.members m ON LOWER(m.email) = LOWER(c.approved_by);

-- ---------------------------------------------------------------
-- 4. guests_history view
-- ---------------------------------------------------------------
CREATE OR REPLACE VIEW public.guests_history AS
SELECT
  g.id,
  g.event_id,
  e.title AS event_title,
  e.date AS event_date,
  g.guest_name,
  g.member_email AS sponsor_email,
  g.member_name AS sponsor_name,
  m.id AS sponsor_member_id,
  m.membership_tier AS sponsor_tier,
  g.status,
  g.check_in_time,
  g.created_date
FROM public.guest_entries g
LEFT JOIN public.events e ON e.id::text = g.event_id
LEFT JOIN public.members m ON LOWER(m.email) = LOWER(g.member_email);

-- ---------------------------------------------------------------
-- 5. membership_summary view — current active counts per tier
-- ---------------------------------------------------------------
CREATE OR REPLACE VIEW public.membership_summary AS
SELECT
  COALESCE(LOWER(m.membership_tier), 'unknown') AS tier,
  COUNT(*) FILTER (WHERE m.membership_tier IS NOT NULL) AS member_count,
  COUNT(*) FILTER (
    WHERE EXISTS (
      SELECT 1 FROM public.subscriptions s
      WHERE LOWER(s.user_email) = LOWER(m.email)
        AND s.status = 'active'
    )
  ) AS active_subscribers,
  AVG(COALESCE(m.guests_used_this_year, 0)) AS avg_guests_used,
  AVG(COALESCE(m.comps_used_this_year, 0)) AS avg_comps_used
FROM public.members m
WHERE m.membership_tier IS NOT NULL
GROUP BY LOWER(m.membership_tier);

-- ---------------------------------------------------------------
-- 6. subscription_revenue view — billed monthly equivalent per tier
-- ---------------------------------------------------------------
CREATE OR REPLACE VIEW public.subscription_revenue AS
SELECT
  LOWER(s.membership_tier) AS tier,
  s.billing_cycle,
  COUNT(*) AS active_count,
  SUM(
    CASE s.billing_cycle
      WHEN 'monthly' THEN s.amount
      WHEN 'yearly' THEN s.amount / 12.0
      ELSE 0
    END
  ) AS monthly_revenue,
  SUM(s.amount) AS billed_total
FROM public.subscriptions s
WHERE s.status = 'active'
GROUP BY LOWER(s.membership_tier), s.billing_cycle;

-- ---------------------------------------------------------------
-- 7. volunteer_summary view — per-event fill, completion, no-show
-- ---------------------------------------------------------------
CREATE OR REPLACE VIEW public.volunteer_summary AS
SELECT
  e.id AS event_id,
  e.title AS event_title,
  e.date AS event_date,
  COUNT(DISTINCT vs.id) AS shift_count,
  COALESCE(SUM(vs.positions_available), 0) AS positions_total,
  COALESCE(SUM(vs.positions_filled), 0) AS positions_filled,
  COUNT(DISTINCT va.id) AS assignments_total,
  COUNT(DISTINCT va.id) FILTER (WHERE va.status = 'completed') AS assignments_completed,
  COUNT(DISTINCT va.id) FILTER (WHERE va.status = 'no_show') AS assignments_no_show,
  COUNT(DISTINCT va.id) FILTER (WHERE va.status = 'cancelled') AS assignments_cancelled,
  CASE
    WHEN COALESCE(SUM(vs.positions_available), 0) > 0
    THEN ROUND(
      100.0 * COALESCE(SUM(vs.positions_filled), 0) / SUM(vs.positions_available),
      1
    )
    ELSE 0
  END AS fill_rate_pct
FROM public.events e
LEFT JOIN public.volunteer_shifts vs ON vs.event_id = e.id::text
LEFT JOIN public.volunteer_assignments va ON va.event_id = e.id::text
GROUP BY e.id, e.title, e.date;

-- ---------------------------------------------------------------
-- 8. integration_health view — quick "is anything broken?" check
-- ---------------------------------------------------------------
CREATE OR REPLACE VIEW public.integration_health AS
WITH last_success AS (
  SELECT DISTINCT ON (source) source, started_at AS last_success_at, duration_ms AS last_success_ms
  FROM public.sync_logs
  WHERE status = 'success'
  ORDER BY source, started_at DESC
),
last_failure AS (
  SELECT DISTINCT ON (source) source, started_at AS last_failure_at, error AS last_failure_error
  FROM public.sync_logs
  WHERE status IN ('failure','partial')
  ORDER BY source, started_at DESC
),
totals AS (
  SELECT source,
         COUNT(*) FILTER (WHERE status = 'success') AS success_count,
         COUNT(*) FILTER (WHERE status = 'failure') AS failure_count,
         COUNT(*) FILTER (WHERE status = 'partial') AS partial_count,
         COUNT(*) AS total_count
  FROM public.sync_logs
  WHERE started_at > NOW() - INTERVAL '30 days'
  GROUP BY source
)
SELECT
  COALESCE(t.source, ls.source, lf.source) AS source,
  ls.last_success_at,
  ls.last_success_ms,
  lf.last_failure_at,
  lf.last_failure_error,
  COALESCE(t.success_count, 0) AS success_count_30d,
  COALESCE(t.failure_count, 0) AS failure_count_30d,
  COALESCE(t.partial_count, 0) AS partial_count_30d,
  COALESCE(t.total_count, 0) AS total_count_30d
FROM totals t
FULL OUTER JOIN last_success ls ON ls.source = t.source
FULL OUTER JOIN last_failure lf ON lf.source = COALESCE(t.source, ls.source);

GRANT SELECT ON public.sync_logs TO authenticated;
GRANT SELECT ON public.comps_history TO authenticated;
GRANT SELECT ON public.guests_history TO authenticated;
GRANT SELECT ON public.membership_summary TO authenticated;
GRANT SELECT ON public.subscription_revenue TO authenticated;
GRANT SELECT ON public.volunteer_summary TO authenticated;
GRANT SELECT ON public.integration_health TO authenticated;
