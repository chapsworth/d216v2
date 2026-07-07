-- Schedule auto-sync of Eventbrite + Humanitix ticket data every 15 minutes
-- as a backstop in case webhooks are missed. Webhooks remain primary.
--
-- Requires:
--   • pg_cron extension enabled (Database → Extensions in Supabase dashboard)
--   • pg_net extension enabled (for net.http_post)
--   • app.settings.supabase_url and app.settings.cron_secret set, OR replace
--     placeholders below with your project values.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Drop old job if present so this migration is idempotent
do $$
begin
  if exists (select 1 from cron.job where jobname = 'd216_scheduled_sync_tickets') then
    perform cron.unschedule('d216_scheduled_sync_tickets');
  end if;
end $$;

-- Run every 15 minutes
select cron.schedule(
  'd216_scheduled_sync_tickets',
  '*/15 * * * *',
  $$
    select net.http_post(
      url := current_setting('app.settings.supabase_url', true) || '/functions/v1/scheduled-sync-tickets',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-cron-secret', current_setting('app.settings.cron_secret', true)
      ),
      body := '{}'::jsonb
    );
  $$
);
