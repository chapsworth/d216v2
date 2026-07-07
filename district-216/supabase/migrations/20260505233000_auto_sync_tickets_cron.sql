-- Auto-sync Eventbrite + Humanitix tickets every 15 minutes via pg_cron + pg_net.
-- This calls the scheduled-sync-tickets edge function which iterates per-event
-- to bypass the 150s CPU limit, refreshes metadata first, then syncs attendees.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Idempotently (re)create the schedule.
do $$
declare
  v_url text;
  v_key text;
begin
  -- Read project URL + service-role key from Vault if available, else use env.
  -- These are stored as Supabase project secrets (CRON_SECRET will short-circuit).
  begin
    select decrypted_secret into v_url from vault.decrypted_secrets where name = 'project_url' limit 1;
    select decrypted_secret into v_key from vault.decrypted_secrets where name = 'service_role_key' limit 1;
  exception when others then
    v_url := null; v_key := null;
  end;

  -- Drop any prior versions of this schedule.
  perform cron.unschedule(jobname)
  from cron.job
  where jobname in ('sync-tickets-15min', 'scheduled-sync-tickets', 'sync-tickets');

  -- Schedule every 15 minutes.
  perform cron.schedule(
    'sync-tickets-15min',
    '*/15 * * * *',
    format(
      $cron$
      select net.http_post(
        url := %L,
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || %L
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 120000
      );
      $cron$,
      coalesce(v_url, current_setting('app.settings.supabase_url', true), 'https://vvzbaiqhbdolarshknuo.supabase.co') || '/functions/v1/scheduled-sync-tickets',
      coalesce(v_key, current_setting('app.settings.service_role_key', true), '')
    )
  );
end $$;
