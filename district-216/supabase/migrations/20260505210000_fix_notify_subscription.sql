-- Fix notify_on_subscription: column is membership_tier, not tier.
create or replace function public.notify_on_subscription()
returns trigger
language plpgsql
security definer
as $$
begin
  insert into public.notifications (user_email, title, message, type, action_url, related_id)
  values (
    new.user_email,
    'Welcome to District 216!',
    'Your ' || coalesce(new.membership_tier, 'membership') || ' membership is now active. Explore events, connect with the community, and enjoy your benefits.',
    'membership',
    '/Profile',
    new.id::text
  );
  return new;
end;
$$;

-- Drop the debug helper from 20260505200000_debug_subs.sql
drop function if exists public._d216_debug_subs_triggers();
