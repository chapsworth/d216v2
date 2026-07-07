-- Enrich rsvps with ticket-buyer data pulled from Eventbrite / Humanitix.
-- Keeps everything queryable from the same row that holds the check_in_code,
-- so the door scanner has all the context it needs in one shot.

alter table public.rsvps
  add column if not exists phone        text,
  add column if not exists ticket_type  text,
  add column if not exists amount_paid  numeric(10,2),
  add column if not exists external_id  text,    -- EB order_id or HX _id (idempotency)
  add column if not exists barcode      text;    -- EB ticket barcode (also scannable)

create index if not exists idx_rsvps_external_id on public.rsvps (external_id) where external_id is not null;
create index if not exists idx_rsvps_barcode on public.rsvps (barcode) where barcode is not null;

-- Door scanner can also look up by barcode now.
comment on column public.rsvps.barcode is 'External ticket barcode from Eventbrite (scannable as fallback to check_in_code).';
comment on column public.rsvps.external_id is 'External order ID — used for sync idempotency.';
