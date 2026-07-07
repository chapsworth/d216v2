-- Simpler scheduled-sync-tickets cron (function deployed with --no-verify-jwt
-- so no Authorization header is required).
do $$
begin
  perform cron.unschedule(jobname)
  from cron.job
  where jobname = 'sync-tickets-15min';
end $$;

select cron.schedule(
  'sync-tickets-15min',
  '*/15 * * * *',
  $$
  select net.http_post(
    url := 'https://vvzbaiqhbdolarshknuo.supabase.co/functions/v1/scheduled-sync-tickets',
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := '{}'::jsonb,
    timeout_milliseconds := 150000
  );
  $$
);
