-- Fix: function name on Supabase is camelCase (scheduledSyncTickets), not kebab.
create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'd216_scheduled_sync_tickets') then
    perform cron.unschedule('d216_scheduled_sync_tickets');
  end if;
end $$;

select cron.schedule(
  'd216_scheduled_sync_tickets',
  '*/15 * * * *',
  $$
    select net.http_post(
      url := 'https://vvzbaiqhbdolarshknuo.supabase.co/functions/v1/scheduledSyncTickets',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-cron-secret', '3bbd770856e15c9d7f594eef3eaf012d2f8943ab1be298f4fe66c9d4c99f3620'
      ),
      body := '{}'::jsonb
    );
  $$
);
