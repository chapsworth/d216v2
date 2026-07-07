-- Analytics + history retention
--
-- Goals:
--   1. Make sure check-in / RSVP / comp / event data is preserved forever
--      (no row is ever deleted by app logic). This file does NOT delete
--      anything. It just makes the existing data fast to query for analytics.
--
--   2. Add indexes that make time-series + per-event analytics queries cheap.
--
--   3. Expose an `attendance_history` view that joins `event_check_ins` with
--      `events` so the Analytics page can pull a single denormalized stream.
--
--   4. Expose a `member_engagement` view that aggregates attendance per
--      member + tier so we can chart "patterns and numbers" without expensive
--      joins on every page load.
--
--   5. Expose `event_attendance_summary` — one row per event, used for the
--      "events history" list on the Analytics page.

-- ── 1. Indexes ─────────────────────────────────────────────────────────────

-- Defensive: ensure the columns the views below depend on actually exist.
-- (`checked_out_at` originated in a mobile-only migration that may not have
-- been applied to every linked database.)
ALTER TABLE public.event_check_ins
  ADD COLUMN IF NOT EXISTS checked_out_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_event_check_ins_time
  ON public.event_check_ins (check_in_time DESC);

CREATE INDEX IF NOT EXISTS idx_event_check_ins_event_time
  ON public.event_check_ins (event_id, check_in_time DESC);

CREATE INDEX IF NOT EXISTS idx_event_check_ins_email_lower
  ON public.event_check_ins (lower(user_email));

CREATE INDEX IF NOT EXISTS idx_rsvps_event_status
  ON public.rsvps (event_id, status);

CREATE INDEX IF NOT EXISTS idx_comps_event_status
  ON public.comps (event_id, status);

CREATE INDEX IF NOT EXISTS idx_events_date
  ON public.events (date DESC);

-- ── 2. Attendance history view ─────────────────────────────────────────────
-- Single denormalized stream of every check-in with the event metadata
-- attached. Frontend can filter by date range, event_type, tier, etc.

DROP VIEW IF EXISTS public.attendance_history;
CREATE VIEW public.attendance_history AS
SELECT
  ci.id                                         AS check_in_id,
  ci.event_id,
  e.title                                       AS event_title,
  e.event_type,
  e.date                                        AS event_date,
  e.location                                    AS event_location,
  ci.user_email,
  ci.user_name,
  ci.check_in_time,
  ci.checked_out_at,
  ci.check_in_method,
  ci.is_vip,
  CASE
    WHEN ci.user_email LIKE 'guest+%@d216.local' THEN 'guest'
    WHEN ci.user_email LIKE 'comp+%@d216.local'  THEN 'comp'
    ELSE 'member'
  END                                           AS attendee_kind,
  m.id                                          AS member_id,
  m.membership_tier,
  m.role                                        AS member_role
FROM public.event_check_ins ci
LEFT JOIN public.events e   ON e.id::text = ci.event_id
LEFT JOIN public.members m  ON lower(COALESCE(m.email, m.created_by)) = lower(ci.user_email);

GRANT SELECT ON public.attendance_history TO authenticated, service_role;

-- ── 3. Per-event summary ───────────────────────────────────────────────────

DROP VIEW IF EXISTS public.event_attendance_summary;
CREATE VIEW public.event_attendance_summary AS
SELECT
  e.id                                          AS event_id,
  e.title,
  e.event_type,
  e.date,
  e.location,
  e.max_attendees,
  COUNT(ci.id)                                  AS total_checked_in,
  COUNT(*) FILTER (WHERE ci.user_email LIKE 'guest+%@d216.local') AS guest_count,
  COUNT(*) FILTER (WHERE ci.user_email LIKE 'comp+%@d216.local')  AS comp_count,
  COUNT(*) FILTER (
    WHERE ci.user_email NOT LIKE 'guest+%@d216.local'
      AND ci.user_email NOT LIKE 'comp+%@d216.local'
  )                                             AS member_count,
  COUNT(*) FILTER (WHERE ci.is_vip)             AS vip_count,
  MIN(ci.check_in_time)                         AS first_check_in,
  MAX(ci.check_in_time)                         AS last_check_in,
  (SELECT COUNT(*) FROM public.rsvps r WHERE r.event_id = e.id::text AND r.status = 'going') AS rsvp_going_count
FROM public.events e
LEFT JOIN public.event_check_ins ci ON ci.event_id = e.id::text
GROUP BY e.id;

GRANT SELECT ON public.event_attendance_summary TO authenticated, service_role;

-- ── 4. Per-member engagement ───────────────────────────────────────────────
-- Counts attendance per member so we can chart "who shows up the most"
-- and identify churn (last_attended > 90 days ago).

DROP VIEW IF EXISTS public.member_engagement;
CREATE VIEW public.member_engagement AS
SELECT
  m.id                                          AS member_id,
  m.email,
  m.created_by,
  COALESCE(m.full_name, m.name, m.email)        AS display_name,
  m.membership_tier,
  m.role,
  m.joined_date,
  COUNT(ci.id)                                  AS lifetime_check_ins,
  COUNT(ci.id) FILTER (WHERE ci.check_in_time > now() - interval '30 days') AS check_ins_30d,
  COUNT(ci.id) FILTER (WHERE ci.check_in_time > now() - interval '90 days') AS check_ins_90d,
  COUNT(ci.id) FILTER (WHERE ci.check_in_time > now() - interval '365 days') AS check_ins_365d,
  MAX(ci.check_in_time)                         AS last_check_in,
  MIN(ci.check_in_time)                         AS first_check_in,
  COALESCE(m.guests_used_this_year, 0)          AS guests_used_this_year,
  COALESCE(m.comps_used_this_year, 0)           AS comps_used_this_year
FROM public.members m
LEFT JOIN public.event_check_ins ci
  ON lower(ci.user_email) = lower(COALESCE(m.email, m.created_by))
  AND ci.user_email NOT LIKE 'guest+%@d216.local'
  AND ci.user_email NOT LIKE 'comp+%@d216.local'
GROUP BY m.id;

GRANT SELECT ON public.member_engagement TO authenticated, service_role;
