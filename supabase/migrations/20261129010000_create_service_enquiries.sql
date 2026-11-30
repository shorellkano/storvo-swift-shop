create table if not exists public.service_enquiries (
  id uuid primary key default gen_random_uuid(),

  store_id uuid not null
    references public.stores(id)
    on delete cascade,

  service_id uuid
    references public.services(id)
    on delete set null,

  customer_name text not null,

  customer_email text,

  customer_phone text,

  message text,

  status text not null default 'new'
    check (
      status in (
        'new',
        'contacted',
        'quoted',
        'won',
        'lost'
      )
    ),

  source text not null default 'storefront',

  created_at timestamptz not null default now(),

  updated_at timestamptz not null default now()
);

create index if not exists
  service_enquiries_store_id_idx
on public.service_enquiries(store_id);

create index if not exists
  service_enquiries_service_id_idx
on public.service_enquiries(service_id);

create index if not exists
  service_enquiries_created_at_idx
on public.service_enquiries(created_at desc);

create index if not exists
  service_enquiries_status_idx
on public.service_enquiries(status);

alter table public.service_enquiries
enable row level security;

create policy
  "Store owners can view their service enquiries"
on public.service_enquiries
for select
using (
  exists (
    select 1
    from public.stores
    where stores.id = service_enquiries.store_id
      and stores.user_id = auth.uid()
  )
);

create policy
  "Store owners can update their service enquiries"
on public.service_enquiries
for update
using (
  exists (
    select 1
    from public.stores
    where stores.id = service_enquiries.store_id
      and stores.user_id = auth.uid()
  )
);

create policy
  "Anyone can create service enquiries"
on public.service_enquiries
for insert
with check (
  exists (
    select 1
    from public.stores
    where stores.id = service_enquiries.store_id
      and stores.is_active = true
  )
);