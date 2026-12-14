begin;
create table public.storvo_digital_buyer_test (
  reference text primary key check (reference ~ '^storvo-buyer-test-[a-f0-9]{32}$'),
  buyer_token_hash text not null check (buyer_token_hash ~ '^[a-f0-9]{64}$'),
  product_id uuid not null references public.products(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  email text not null,
  amount_kobo integer not null check (amount_kobo > 0),
  object_path text not null,
  filename text not null,
  created_at timestamptz not null default now()
);
alter table public.storvo_digital_buyer_test enable row level security;
revoke all on public.storvo_digital_buyer_test from public, anon, authenticated;
grant select, insert on public.storvo_digital_buyer_test to service_role;
commit;
