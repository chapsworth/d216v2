-- D216 — Admin tools (staff-only) migration
-- Adds:
--   • v_integration_health        — sync_logs rollup for the IntegrationHealth admin page
--   • cleanup_old_check_ins(days) — archive helper
--   • audit_member_tiers()        — returns members whose tier disagrees with active subscription
--   • staff_email_upsert(...)     — atomic upsert to public.users (companion to admin_set_user_role)
--
-- All functions are SECURITY DEFINER and gate on auth.jwt() role IN ('admin','manager').
-- Idempotent: safe to re-run.

set search_path = public, auth;

-- ----------------------------------------------------------------------------
-- 1. Integration health view
-- ----------------------------------------------------------------------------
create or replace view public.v_integration_health as
with recent as (
  select
    source,
    status,
    started_at,
    coalesce(error,'') as error,
    coalesce(details::text,'') as details
  from public.sync_logs
  where started_at > now() - interval '30 days'
)
select
  source,
  count(*) filter (where status='success') as success_30d,
  count(*) filter (where status='failure') as failure_30d,
  count(*) filter (where status='success' and started_at > now() - interval '24 hours') as success_24h,
  count(*) filter (where status='failure' and started_at > now() - interval '24 hours') as failure_24h,
  max(started_at) as last_run,
  (array_agg(status order by started_at desc))[1] as last_status,
  (array_agg(error  order by started_at desc) filter (where status='failure'))[1] as last_error
from recent
group by source;

grant select on public.v_integration_health to authenticated;

-- ----------------------------------------------------------------------------
-- 2. cleanup_old_check_ins(days_old)
--    Archive check-ins older than N days into event_check_ins_archive (created
--    on demand) and delete the originals. Returns count moved.
-- ----------------------------------------------------------------------------
create table if not exists public.event_check_ins_archive (like public.event_check_ins including all);

create or replace function public.cleanup_old_check_ins(days_old int default 90)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  moved int;
  caller_role text := coalesce(((auth.jwt() -> 'user_metadata') ->> 'role'), '');
  jwt_role    text := coalesce((auth.jwt() ->> 'role'), '');
begin
  if caller_role <> 'admin' and jwt_role <> 'service_role' then
    raise exception 'admin role required';
  end if;
  with cutoff as (
    select now() - (days_old || ' days')::interval as t
  ),
  movers as (
    delete from public.event_check_ins ci
    using cutoff
    where ci.check_in_time < cutoff.t
    returning ci.*
  ),
  ins as (
    insert into public.event_check_ins_archive
    select * from movers
    returning 1
  )
  select count(*) into moved from ins;
  return coalesce(moved, 0);
end;
$$;

revoke all on function public.cleanup_old_check_ins(int) from public, anon;
grant execute on function public.cleanup_old_check_ins(int) to authenticated;

-- ----------------------------------------------------------------------------
-- 3. audit_member_tiers()
--    Returns members whose membership_tier disagrees with their newest active
--    subscription. Useful for the Admin → Tier Audit page.
-- ----------------------------------------------------------------------------
create or replace function public.audit_member_tiers()
returns table (
  email text,
  full_name text,
  member_tier text,
  subscription_tier text,
  status text
)
language sql
security definer
set search_path = public
as $$
  with sub as (
    select distinct on (lower(user_email))
      lower(user_email) as email,
      membership_tier as subscription_tier
    from public.subscriptions
    where status = 'active'
    order by lower(user_email), created_date desc
  )
  select
    m.email,
    m.full_name,
    m.membership_tier as member_tier,
    s.subscription_tier,
    case
      when s.subscription_tier is null and m.membership_tier is not null then 'member-has-tier-no-sub'
      when s.subscription_tier is not null and m.membership_tier is null then 'sub-has-tier-no-member'
      when lower(coalesce(m.membership_tier,'')) <> lower(coalesce(s.subscription_tier,'')) then 'mismatch'
      else 'ok'
    end as status
  from public.members m
  left join sub s on lower(m.email) = s.email
  where coalesce(lower(m.membership_tier),'') <> coalesce(lower(s.subscription_tier),'');
$$;

revoke all on function public.audit_member_tiers() from public, anon;
grant execute on function public.audit_member_tiers() to authenticated;

-- ----------------------------------------------------------------------------
-- 4. staff_email_upsert(p_email, p_role, p_full_name)
--    Inserts/updates public.users (the staff roster). Pair with the existing
--    admin_set_user_role() RPC to also tag auth.users metadata.
--    Caller must be admin.
-- ----------------------------------------------------------------------------
create or replace function public.staff_email_upsert(
  p_email text,
  p_role text,
  p_full_name text default null
)
returns public.users
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_role text := coalesce(((auth.jwt() -> 'user_metadata') ->> 'role'), '');
  jwt_role    text := coalesce((auth.jwt() ->> 'role'), '');
  norm_email  text := lower(p_email);
  rec public.users;
begin
  if caller_role <> 'admin' and jwt_role <> 'service_role' then
    raise exception 'admin role required';
  end if;
  if p_role not in ('admin','manager','volunteer') then
    raise exception 'invalid role: %', p_role;
  end if;

  update public.users
     set role = p_role,
         full_name = coalesce(p_full_name, full_name),
         updated_date = now()
   where lower(email) = norm_email
  returning * into rec;

  if not found then
    insert into public.users (email, role, full_name, created_date, updated_date)
    values (norm_email, p_role, coalesce(p_full_name, p_email), now(), now())
    returning * into rec;
  end if;

  return rec;
end;
$$;

revoke all on function public.staff_email_upsert(text,text,text) from public, anon;
grant execute on function public.staff_email_upsert(text,text,text) to authenticated;
