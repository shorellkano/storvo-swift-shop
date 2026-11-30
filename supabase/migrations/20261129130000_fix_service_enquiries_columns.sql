alter table public.service_enquiries
  add column if not exists customer_name text,
  add column if not exists customer_email text,
  add column if not exists customer_phone text,
  add column if not exists message text,
  add column if not exists status text default 'new',
  add column if not exists source text default 'storefront',
  add column if not exists updated_at timestamptz default now();

notify pgrst, 'reload schema';