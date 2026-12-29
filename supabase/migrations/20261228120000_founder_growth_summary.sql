create schema if not exists storvo_internal;
revoke all on schema storvo_internal from public, anon, authenticated;

create table if not exists storvo_internal.growth_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table storvo_internal.growth_admins enable row level security;
revoke all on storvo_internal.growth_admins from public, anon, authenticated;

create or replace function public.founder_growth_summary(signup_days integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  if auth.uid() is null or not exists (
    select 1 from storvo_internal.growth_admins where user_id = auth.uid()
  ) then
    raise exception 'Founder dashboard access required' using errcode = '42501';
  end if;

  if signup_days is null or signup_days not in (7, 30, 90) then
    raise exception 'Unsupported signup period' using errcode = '22023';
  end if;

  with accounts as (
    select count(*) as total,
           count(*) filter (where email_confirmed_at is not null) as verified,
           count(*) filter (where created_at >= now() - signup_days * interval '1 day') as recent
    from auth.users
    where deleted_at is null and not coalesce(is_anonymous, false)
  ),
  website_plans as (
    select site.user_id, site.is_active,
      case
        when subscription.plan = 'pro' and subscription.expires_at <= now() then 'expired_pro'
        when subscription.plan = 'pro' and subscription.is_active
          and (subscription.expires_at is null or subscription.expires_at > now()) then 'active_pro'
        when subscription.plan = 'pro' then 'inactive_pro'
        when subscription.plan = 'free' and subscription.is_active then 'free'
        else 'unclassified'
      end as status
    from public.stores site
    left join public.subscriptions subscription on subscription.store_id = site.id
  ),
  sites as (
    select count(*) as total,
           count(distinct user_id) as owners,
           count(*) filter (where is_active) as live,
           count(*) filter (where is_active and status = 'free') as live_free,
           count(distinct user_id) filter (where is_active and status = 'free') as free_owners,
           count(*) filter (where is_active and status = 'active_pro') as live_pro,
           count(distinct user_id) filter (where is_active and status = 'active_pro') as pro_owners,
           count(*) filter (where is_active and status = 'expired_pro') as expired_pro,
           count(*) filter (where is_active and status = 'inactive_pro') as inactive_pro,
           count(*) filter (where is_active and status = 'unclassified') as unclassified
    from website_plans
  )
  select jsonb_build_object(
    'accounts', to_jsonb(accounts), 'sites', to_jsonb(sites), 'asOf', now()
  ) into result
  from accounts cross join sites;
  return result;
end;
$$;

revoke all on function public.founder_growth_summary(integer) from public, anon, authenticated;
grant execute on function public.founder_growth_summary(integer) to authenticated;
