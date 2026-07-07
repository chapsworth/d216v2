-- Dedupe duplicate member rows.
--
-- Root cause: syncWordPress / syncCircleSo / scheduledSyncCircle / wordpressWebhook
-- previously called Member.create(memberData) without setting `created_by` or
-- `email`, so the lookup on the next run (Member.filter({ created_by }))
-- never matched the just-created row. Each subsequent sync added another
-- duplicate. Edge functions are now fixed in a parallel commit.
--
-- This migration:
--   1. Picks a canonical (keeper) row per email — earliest created_date wins.
--   2. Coalesces non-null fields from duplicates into the keeper so we don't
--      lose tier/photo/bio/etc.
--   3. Re-points any FK references that store member_id (members.id) — there
--      are none in the schema today, but check_in / guest / comp tables are
--      keyed by email so they'll naturally map to the survivor.
--   4. Deletes the duplicate rows.
--
-- Idempotent: re-running on a clean table is a no-op.

-- ---------------------------------------------------------------
-- 1. Build a working set of duplicate keys.
--    Key precedence: lower(email) when present, else lower(created_by).
-- ---------------------------------------------------------------
WITH ranked AS (
  SELECT
    id,
    LOWER(COALESCE(NULLIF(email, ''), NULLIF(created_by, ''))) AS dedup_key,
    created_date,
    ROW_NUMBER() OVER (
      PARTITION BY LOWER(COALESCE(NULLIF(email, ''), NULLIF(created_by, '')))
      ORDER BY created_date NULLS LAST, id
    ) AS rn
  FROM public.members
  WHERE COALESCE(NULLIF(email, ''), NULLIF(created_by, '')) IS NOT NULL
),
keepers AS (
  SELECT id AS keeper_id, dedup_key
  FROM ranked
  WHERE rn = 1
),
dupes AS (
  SELECT r.id AS dupe_id, k.keeper_id, r.dedup_key
  FROM ranked r
  JOIN keepers k USING (dedup_key)
  WHERE r.rn > 1
)
-- ---------------------------------------------------------------
-- 2. Coalesce useful columns from duplicates into the keeper.
--    For each text/scalar column, take the keeper's value if non-null,
--    otherwise the first non-null value from any duplicate.
--    For numeric counters, take the MAX so we don't reset usage.
-- ---------------------------------------------------------------
, coalesced AS (
  SELECT
    k.keeper_id,
    -- text fields: prefer keeper, fall back to any dupe
    COALESCE(km.email, MAX(dm.email))                     AS email,
    COALESCE(km.created_by, MAX(dm.created_by))           AS created_by,
    COALESCE(km.full_name, MAX(dm.full_name))             AS full_name,
    COALESCE(km.name, MAX(dm.name))                       AS name,
    COALESCE(km.phone, MAX(dm.phone))                     AS phone,
    COALESCE(km.membership_tier, MAX(dm.membership_tier)) AS membership_tier,
    COALESCE(km.profile_photo_url, MAX(dm.profile_photo_url)) AS profile_photo_url,
    COALESCE(km.bio, MAX(dm.bio))                         AS bio,
    COALESCE(km.wordpress_id, MAX(dm.wordpress_id))       AS wordpress_id,
    COALESCE(km.circle_so_id, MAX(dm.circle_so_id))       AS circle_so_id,
    COALESCE(km.joined_date, MAX(dm.joined_date))         AS joined_date,
    -- numeric counters: take MAX so we don't lose usage history
    GREATEST(COALESCE(km.guests_used_this_year, 0),
             COALESCE(MAX(dm.guests_used_this_year), 0))  AS guests_used_this_year,
    GREATEST(COALESCE(km.comps_used_this_year, 0),
             COALESCE(MAX(dm.comps_used_this_year), 0))   AS comps_used_this_year,
    GREATEST(COALESCE(km.annual_guest_allowance, 0),
             COALESCE(MAX(dm.annual_guest_allowance), 0)) AS annual_guest_allowance
  FROM keepers k
  JOIN public.members km ON km.id = k.keeper_id
  LEFT JOIN dupes d ON d.keeper_id = k.keeper_id
  LEFT JOIN public.members dm ON dm.id = d.dupe_id
  GROUP BY k.keeper_id, km.email, km.created_by, km.full_name, km.name,
           km.phone, km.membership_tier, km.profile_photo_url, km.bio,
           km.wordpress_id, km.circle_so_id, km.joined_date,
           km.guests_used_this_year, km.comps_used_this_year,
           km.annual_guest_allowance
)
UPDATE public.members m
SET
  email                  = c.email,
  created_by             = c.created_by,
  full_name              = c.full_name,
  name                   = c.name,
  phone                  = c.phone,
  membership_tier        = c.membership_tier,
  profile_photo_url      = c.profile_photo_url,
  bio                    = c.bio,
  wordpress_id           = c.wordpress_id,
  circle_so_id           = c.circle_so_id,
  joined_date            = c.joined_date,
  guests_used_this_year  = c.guests_used_this_year,
  comps_used_this_year   = c.comps_used_this_year,
  annual_guest_allowance = c.annual_guest_allowance
FROM coalesced c
WHERE m.id = c.keeper_id;

-- ---------------------------------------------------------------
-- 3. Delete the duplicates.
-- ---------------------------------------------------------------
DELETE FROM public.members
WHERE id IN (
  SELECT r.id
  FROM (
    SELECT
      id,
      ROW_NUMBER() OVER (
        PARTITION BY LOWER(COALESCE(NULLIF(email, ''), NULLIF(created_by, '')))
        ORDER BY created_date NULLS LAST, id
      ) AS rn
    FROM public.members
    WHERE COALESCE(NULLIF(email, ''), NULLIF(created_by, '')) IS NOT NULL
  ) r
  WHERE r.rn > 1
);

-- ---------------------------------------------------------------
-- 4. Backfill missing email / created_by on the survivors so future
--    Member.filter({ created_by }) lookups succeed.
-- ---------------------------------------------------------------
UPDATE public.members
SET created_by = email
WHERE (created_by IS NULL OR created_by = '')
  AND email IS NOT NULL
  AND email <> '';

UPDATE public.members
SET email = created_by
WHERE (email IS NULL OR email = '')
  AND created_by IS NOT NULL
  AND created_by <> '';

-- ---------------------------------------------------------------
-- 5. Add a partial unique index on lower(email) so any future code path
--    that tries to insert a duplicate fails fast instead of silently
--    creating yet another row.
-- ---------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS members_lower_email_unique
  ON public.members (LOWER(email))
  WHERE email IS NOT NULL AND email <> '';
