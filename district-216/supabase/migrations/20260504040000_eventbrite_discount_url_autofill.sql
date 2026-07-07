-- Auto-derive eventbrite_discount_url for every event from its eventbrite_id.
--
-- The discount URL pattern is identical across every D216 event:
--   https://www.eventbrite.com/e/<EVENTBRITE_ID>/?discount=D216GUESTS50
--
-- Only the numeric event id changes. This migration:
--   1. Backfills `eventbrite_discount_url` for every existing event that has
--      an `eventbrite_id` but no discount URL yet.
--   2. Installs a trigger that auto-fills the discount URL whenever a new
--      event is inserted/updated with an `eventbrite_id` (so future syncs
--      and manual creates get it for free).
--
-- Discount code is hard-coded here. To rotate it, change the literal in both
-- the UPDATE and the trigger function.

-- 1. Backfill existing rows.
UPDATE public.events
SET eventbrite_discount_url =
  'https://www.eventbrite.com/e/' || eventbrite_id || '/?discount=D216GUESTS50'
WHERE eventbrite_id IS NOT NULL
  AND eventbrite_id <> ''
  AND (eventbrite_discount_url IS NULL OR eventbrite_discount_url = '');

-- 2. Trigger to keep it filled in going forward.
CREATE OR REPLACE FUNCTION public.events_autofill_discount_url()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.eventbrite_id IS NOT NULL
     AND NEW.eventbrite_id <> ''
     AND (NEW.eventbrite_discount_url IS NULL OR NEW.eventbrite_discount_url = '')
  THEN
    NEW.eventbrite_discount_url :=
      'https://www.eventbrite.com/e/' || NEW.eventbrite_id || '/?discount=D216GUESTS50';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS events_autofill_discount_url_trg ON public.events;
CREATE TRIGGER events_autofill_discount_url_trg
  BEFORE INSERT OR UPDATE OF eventbrite_id ON public.events
  FOR EACH ROW
  EXECUTE FUNCTION public.events_autofill_discount_url();
