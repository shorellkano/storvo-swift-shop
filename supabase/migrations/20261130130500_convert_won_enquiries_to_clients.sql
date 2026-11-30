-- ============================================================
-- Storvo Service CRM
-- Convert WON service enquiries into customers / clients
-- ============================================================

-- Service enquiries should be able to point to the client
-- they ultimately converted into.
alter table public.service_enquiries
  add column if not exists customer_id uuid
  references public.customers(id)
  on delete set null;

create index if not exists service_enquiries_customer_id_idx
  on public.service_enquiries(customer_id);


-- Service enquiries allow either phone OR email.
-- Existing ecommerce checkout can continue supplying phone,
-- but service clients must not require one.
alter table public.customers
  alter column phone drop not null;


create or replace function public.convert_won_service_enquiry_to_client()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_customer_id uuid;
  v_name text;
  v_email text;
  v_phone text;
  v_normalized_phone text;
begin

  -- Only act when the enquiry is Won and has not already
  -- been linked to a client.
  if new.status <> 'won'
     or new.customer_id is not null then
    return new;
  end if;


  v_name :=
    coalesce(
      nullif(trim(new.customer_name), ''),
      nullif(trim(new.client_name), ''),
      'Client'
    );

  v_email :=
    coalesce(
      nullif(trim(new.customer_email), ''),
      nullif(trim(new.client_email), '')
    );

  v_phone :=
    coalesce(
      nullif(trim(new.customer_phone), ''),
      nullif(trim(new.client_phone), '')
    );

  v_normalized_phone :=
    case
      when v_phone is not null
      then regexp_replace(
        v_phone,
        '\D',
        '',
        'g'
      )
      else null
    end;


  -- Try to reuse an existing client from the same business.
  -- Phone gets matched in normalized form, with email as
  -- another identity signal.
  select c.id
  into v_customer_id
  from public.customers c
  where c.store_id = new.store_id
    and (
      (
        v_email is not null
        and c.email is not null
        and lower(trim(c.email)) = lower(v_email)
      )
      or
      (
        v_normalized_phone is not null
        and nullif(
          regexp_replace(
            coalesce(c.phone, ''),
            '\D',
            '',
            'g'
          ),
          ''
        ) = v_normalized_phone
      )
    )
  order by c.created_at asc
  limit 1;


  -- No existing client found: create one.
  if v_customer_id is null then

    insert into public.customers (
      store_id,
      name,
      email,
      phone
    )
    values (
      new.store_id,
      v_name,
      v_email,
      v_phone
    )
    returning id
    into v_customer_id;

  else

    -- Existing client found.
    -- Fill in any missing information without erasing
    -- information already saved against the client.
    update public.customers
    set
      name =
        case
          when name is null
            or trim(name) = ''
          then v_name
          else name
        end,

      email =
        case
          when email is null
            or trim(email) = ''
          then v_email
          else email
        end,

      phone =
        case
          when phone is null
            or trim(phone) = ''
          then v_phone
          else phone
        end,

      updated_at = now()

    where id = v_customer_id;

  end if;


  new.customer_id :=
    v_customer_id;

  return new;

end;
$$;


drop trigger if exists service_enquiry_won_to_client
  on public.service_enquiries;

create trigger service_enquiry_won_to_client
before insert or update of status
on public.service_enquiries
for each row
execute function public.convert_won_service_enquiry_to_client();


-- Backfill any enquiries that may already have been marked Won
-- before this CRM conversion existed.
update public.service_enquiries
set status = status
where status = 'won'
  and customer_id is null;


notify pgrst, 'reload schema';