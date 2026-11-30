create table if not exists public.store_views (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  source text,
  path text,
  created_at timestamptz not null default now()
);

create index if not exists store_views_store_id_idx
  on public.store_views(store_id);

create index if not exists store_views_created_at_idx
  on public.store_views(created_at);

alter table public.store_views enable row level security;

drop policy if exists "Anyone can record storefront views"
  on public.store_views;

create policy "Anyone can record storefront views"
  on public.store_views
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Store owners can view storefront views"
  on public.store_views;

create policy "Store owners can view storefront views"
  on public.store_views
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.stores
      where stores.id = store_views.store_id
        and stores.user_id = auth.uid()
    )
  );

notify pgrst, 'reload schema';