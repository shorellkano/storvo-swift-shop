create table public.storvo_legacy_paystack_receipts (
  reference text primary key,
  store_id uuid not null references public.stores(id) on delete cascade,
  paid_at timestamptz not null
);

alter table public.storvo_legacy_paystack_receipts enable row level security;
revoke all on public.storvo_legacy_paystack_receipts from public, anon, authenticated;
grant select, insert on public.storvo_legacy_paystack_receipts to service_role;

create function public.storvo_apply_legacy_paystack_payment(
  p_store_id uuid,
  p_reference text,
  p_paid_at timestamptz
) returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into public.storvo_legacy_paystack_receipts (reference, store_id, paid_at)
  values (p_reference, p_store_id, p_paid_at)
  on conflict (reference) do nothing;

  if not found then
    return false;
  end if;

  insert into public.subscriptions as subscription
    (store_id, plan, is_active, started_at, expires_at, updated_at)
  values
    (p_store_id, 'pro', true, p_paid_at, p_paid_at + interval '1 month', now())
  on conflict (store_id) do update set
    plan = excluded.plan,
    is_active = excluded.is_active,
    started_at = excluded.started_at,
    expires_at = excluded.expires_at,
    updated_at = excluded.updated_at
  where subscription.started_at is null or subscription.started_at < excluded.started_at;

  return found;
end;
$$;

revoke all on function public.storvo_apply_legacy_paystack_payment(uuid, text, timestamptz)
  from public, anon, authenticated;
grant execute on function public.storvo_apply_legacy_paystack_payment(uuid, text, timestamptz)
  to service_role;

notify pgrst, 'reload schema';
