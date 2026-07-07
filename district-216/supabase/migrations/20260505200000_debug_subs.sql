-- Temporary debug helper: list triggers on public.subscriptions and their function source.
create or replace function public._d216_debug_subs_triggers()
returns table (trigger_name text, function_name text, fn_source text, action_timing text)
language sql security definer as $$
  select t.tgname::text,
         p.proname::text,
         pg_get_functiondef(p.oid)::text,
         case t.tgtype & 2 when 2 then 'BEFORE' else 'AFTER' end
  from pg_trigger t
  join pg_class c on c.oid = t.tgrelid
  join pg_namespace n on n.oid = c.relnamespace
  join pg_proc p on p.oid = t.tgfoid
  where n.nspname='public' and c.relname='subscriptions' and not t.tgisinternal;
$$;
revoke all on function public._d216_debug_subs_triggers() from public, anon;
grant execute on function public._d216_debug_subs_triggers() to authenticated;
