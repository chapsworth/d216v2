-- Check-in failure watcher: when sync_logs gets a 'failure' row, also drop a
-- notification for every admin so they see it on the lock screen / in app.

create or replace function public.notify_admins_on_sync_failure()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  admin_email text;
begin
  if new.status <> 'failure' then
    return new;
  end if;
  for admin_email in
    select email from public.users where role = 'admin'
  loop
    insert into public.notifications (user_email, title, message, type, action_url, related_id)
    values (
      admin_email,
      'Sync failure: ' || new.source,
      coalesce(new.error, 'Sync failed for ' || new.source),
      'admin_alert',
      '/StaffAdmin#tools',
      new.id::text
    );
  end loop;
  return new;
end;
$$;

drop trigger if exists trg_notify_admins_on_sync_failure on public.sync_logs;
create trigger trg_notify_admins_on_sync_failure
  after insert on public.sync_logs
  for each row execute function public.notify_admins_on_sync_failure();

-- Tonight-at-the-door view: today's events with live counts.
create or replace view public.v_tonight_events as
select
  e.id,
  e.title,
  e.date,
  e.location,
  (select count(*) from public.rsvps r where r.event_id::text = e.id::text and r.status = 'confirmed') as rsvp_count,
  (select count(*) from public.event_check_ins ci where ci.event_id::text = e.id::text) as check_in_count,
  (select max(check_in_time) from public.event_check_ins ci where ci.event_id::text = e.id::text) as last_check_in
from public.events e
where e.date::date = current_date
order by e.date;

grant select on public.v_tonight_events to authenticated;
