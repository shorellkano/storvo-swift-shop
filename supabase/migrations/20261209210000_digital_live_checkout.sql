begin;

create table public.storvo_digital_payment_intents (
  reference text primary key check (reference ~ '^storvo-digital-live-[a-f0-9]{32}$'),
  token_hash text unique not null check (token_hash ~ '^[a-f0-9]{64}$'),
  store_id uuid not null references public.stores(id),
  product_id uuid not null references public.products(id),
  product_name text not null,
  customer jsonb not null,
  amount_kobo integer not null check (amount_kobo > 0),
  platform_fee_kobo integer not null check (platform_fee_kobo between 0 and amount_kobo),
  subaccount_code text not null,
  provider_subaccount_id text not null,
  object_path text not null,
  filename text not null,
  authorization_url text,
  provider_transaction_id text unique,
  order_id uuid unique references public.orders(id),
  created_at timestamptz not null default now()
);

alter table public.storvo_digital_payment_intents enable row level security;
revoke all on public.storvo_digital_payment_intents from public, anon, authenticated;
grant select, update (authorization_url) on public.storvo_digital_payment_intents to service_role;

create function public.storvo_prepare_digital_payment(
  p_store uuid, p_product uuid, p_reference text, p_token_hash text, p_customer jsonb,
  p_subaccount text, p_provider_subaccount_id text
) returns public.storvo_digital_payment_intents
language plpgsql security definer set search_path = '' as $$
declare
  v_intent public.storvo_digital_payment_intents;
  v_product record;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_token_hash, 0));
  select * into v_intent from public.storvo_digital_payment_intents where token_hash = p_token_hash;
  if found then
    if v_intent.store_id <> p_store or v_intent.product_id <> p_product or v_intent.customer <> p_customer
      then raise exception 'Checkout details changed'; end if;
    return v_intent;
  end if;

  select p.name, p.price, a.object_path, a.filename into v_product
  from public.products p
  join public.stores s on s.id = p.store_id
  join public.storvo_digital_assets a on a.product_id = p.id and a.store_id = s.id
  join public.storvo_merchant_payment_accounts m on m.store_id = s.id and m.mode = 'live'
  where p.id = p_product and s.id = p_store and p.is_active and s.is_active
    and p.product_type::text = 'digital' and p.price between 1 and 21474836
        and coalesce(s.storefront_config->'payment'->>'mode', 'manual') in ('paystack', 'both')
    and m.status = 'connected' and m.subaccount_code = p_subaccount
  for share of p, s, a, m;

  if not found then raise exception 'Digital checkout unavailable'; end if;
  insert into public.storvo_digital_payment_intents (
    reference, token_hash, store_id, product_id, product_name, customer,
    amount_kobo, platform_fee_kobo, subaccount_code, provider_subaccount_id, object_path, filename
  ) values (
    p_reference, p_token_hash, p_store, p_product, v_product.name, p_customer,
    round(v_product.price * 100)::integer,
    case when exists (select 1 from public.subscriptions
      where store_id = p_store and plan = 'pro' and is_active and expires_at > now())
      then 0 else round(v_product.price)::integer end,
    p_subaccount, p_provider_subaccount_id, v_product.object_path, v_product.filename
  ) returning * into v_intent;
  return v_intent;
end;
$$;

create function public.storvo_finalize_digital_payment(p_reference text, p_provider_id text, p_paid_at timestamptz)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_intent public.storvo_digital_payment_intents;
  v_customer uuid;
  v_order uuid;
  v_number text;
  v_total numeric;
begin
  select * into strict v_intent from public.storvo_digital_payment_intents
    where reference = p_reference for update;
  if v_intent.order_id is not null then
    if v_intent.provider_transaction_id <> p_provider_id then raise exception 'Payment mismatch'; end if;
    select order_number into strict v_number from public.orders where id = v_intent.order_id;
    return v_number;
  end if;

  v_total := v_intent.amount_kobo / 100.0;
  v_number := 'ORD-' || upper(replace(gen_random_uuid()::text, '-', ''));
  insert into public.customers(store_id, name, phone, email, variant_checkout_private)
    values (v_intent.store_id, v_intent.customer->>'name', v_intent.customer->>'phone',
      v_intent.customer->>'email', true) returning id into v_customer;
  insert into public.orders(store_id, customer_id, order_number, subtotal, delivery_fee, total, status)
    values (v_intent.store_id, v_customer, v_number, v_total, 0, v_total, 'paid') returning id into v_order;
  insert into public.order_items(order_id, product_id, quantity, unit_price, total, variant_snapshot)
    values (v_order, v_intent.product_id, 1, v_total, v_total,
      jsonb_build_object('product_name', v_intent.product_name, 'product_type', 'digital'));
  insert into public.payments(order_id, store_id, amount, currency, status, paid_at, payment_channel, paystack_reference)
    values (v_order, v_intent.store_id, v_total, 'NGN', 'success', p_paid_at, 'paystack', p_reference);
  update public.storvo_digital_payment_intents
    set provider_transaction_id = p_provider_id, order_id = v_order where reference = p_reference;
  return v_number;
end;
$$;

revoke all on function public.storvo_prepare_digital_payment(uuid,uuid,text,text,jsonb,text,text),
  public.storvo_finalize_digital_payment(text,text,timestamptz) from public, anon, authenticated;
grant execute on function public.storvo_prepare_digital_payment(uuid,uuid,text,text,jsonb,text,text),
  public.storvo_finalize_digital_payment(text,text,timestamptz) to service_role;
commit;
