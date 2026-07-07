-- Enable bidirectional check-in sync with Eventbrite
-- Track which attendees came from Eventbrite and when their check-in was synced back

alter table public.rsvps
  add column if not exists eventbrite_attendee_id text,  -- Eventbrite attendee.id for API calls
  add column if not exists eventbrite_checked_in timestamptz,  -- When this check-in was synced to EB
  add column if not exists eventbrite_check_in_source text;  -- 'app' | 'eventbrite_app' | 'eventbrite_webhook'

create index if not exists idx_rsvps_eventbrite_attendee_id 
  on public.rsvps (eventbrite_attendee_id) 
  where eventbrite_attendee_id is not null;

comment on column public.rsvps.eventbrite_attendee_id is 'Eventbrite attendee ID — used to update check-in status via API.';
comment on column public.rsvps.eventbrite_checked_in is 'Timestamp when check-in was synced to Eventbrite (null if not yet synced).';
comment on column public.rsvps.eventbrite_check_in_source is 'Origin of check-in: app (D216), eventbrite_app, or eventbrite_webhook.';
