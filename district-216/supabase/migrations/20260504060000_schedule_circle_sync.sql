-- Schedule Circle.so member sync hourly. The function `scheduledSyncCircle`
-- already exists in supabase/functions/ and pulls every Circle community member,
-- updating each matching row in `members`. Webhooks (when configured upstream)
-- remain the primary path; this is the safety-net backstop.

create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'd216_scheduled_sync_circle') then
    perform cron.unschedule('d216_scheduled_sync_circle');
  end if;
end $$;

select cron.schedule(
  'd216_scheduled_sync_circle',
  '7 * * * *', -- once per hour at :07 (offset from ticket sync at :00/:15/:30/:45)
  $$
    select net.http_post(
      url := 'https://vvzbaiqhbdolarshknuo.supabase.co/functions/v1/scheduledSyncCircle',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-cron-secret', '3bbd770856e15c9d7f594eef3eaf012d2f8943ab1be298f4fe66c9d4c99f3620'
      ),
      body := '{}'::jsonb
    );
  $$
);
