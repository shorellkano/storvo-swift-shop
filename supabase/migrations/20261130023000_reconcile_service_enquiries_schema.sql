-- Backfill the new CRM columns from the original enquiry columns
update public.service_enquiries
set
  customer_name = coalesce(customer_name, client_name),
  customer_phone = coalesce(customer_phone, client_phone),
  customer_email = coalesce(customer_email, client_email);

-- The new enquiry form allows email OR phone,
-- so the old phone field must no longer be mandatory.
alter table public.service_enquiries
  alter column client_phone drop not null;

notify pgrst, 'reload schema';