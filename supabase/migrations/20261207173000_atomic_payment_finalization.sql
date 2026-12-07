BEGIN;
SET LOCAL lock_timeout='5s';

-- Live checkout is intentionally not enabled anywhere by this migration.
CREATE TABLE public.storvo_live_checkout_gate (
  store_id uuid PRIMARY KEY REFERENCES public.stores(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT false
);
ALTER TABLE public.storvo_live_checkout_gate ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.storvo_live_checkout_gate FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.storvo_live_checkout_gate TO service_role;

-- Immutable, server-priced live snapshot. No browser grants or initializer
-- are introduced here. Future live initialization must enforce the gate.
CREATE TABLE public.storvo_live_payment_intents (
  reference text PRIMARY KEY CHECK(reference ~ '^storvo-live-[a-f0-9]{32}$'),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE RESTRICT,
  request_id uuid NOT NULL,
  mode text NOT NULL DEFAULT 'live' CHECK(mode='live'),
  subaccount_code text NOT NULL CHECK(subaccount_code ~ '^ACCT_[A-Za-z0-9]+$'),
  provider_subaccount_id text NOT NULL CHECK(provider_subaccount_id ~ '^[0-9]+$'),
  amount_kobo integer NOT NULL CHECK(amount_kobo BETWEEN 100 AND 1000000000),
  currency text NOT NULL DEFAULT 'NGN' CHECK(currency='NGN'),
  subtotal numeric NOT NULL CHECK(subtotal>=0),
  fee numeric NOT NULL CHECK(fee>=0),
  customer jsonb NOT NULL CHECK(jsonb_typeof(customer)='object'),
  lines jsonb NOT NULL CHECK(jsonb_typeof(lines)='array'),
  fulfilment jsonb NOT NULL CHECK(jsonb_typeof(fulfilment)='object'),
  status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','paid_review','finalized')),
  provider_transaction_id text UNIQUE,
  verified_at timestamptz,
  review_reason text,
  order_id uuid UNIQUE REFERENCES public.orders(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(store_id,request_id),
  CHECK(amount_kobo=(subtotal+fee)*100),
  CHECK(status<>'finalized' OR (order_id IS NOT NULL AND provider_transaction_id IS NOT NULL AND verified_at IS NOT NULL))
);
ALTER TABLE public.storvo_live_payment_intents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.storvo_live_payment_intents FROM PUBLIC,anon,authenticated,service_role;
-- Read-only service role until a separately reviewed initializer is deployed.
GRANT SELECT ON public.storvo_live_payment_intents TO service_role;

CREATE FUNCTION public.storvo_payment_snapshot_valid(p_lines jsonb,p_subtotal numeric,p_fee numeric,p_amount integer)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
BEGIN
  IF p_lines IS NULL OR jsonb_typeof(p_lines)<>'array' OR p_subtotal IS NULL OR p_fee IS NULL OR p_amount IS NULL THEN RETURN false; END IF;
  IF jsonb_array_length(p_lines) NOT BETWEEN 1 AND 30 OR p_subtotal<0 OR p_fee<0 OR p_subtotal<>round(p_subtotal,2) OR p_fee<>round(p_fee,2) OR p_amount NOT BETWEEN 100 AND 1000000000 OR (p_subtotal+p_fee)*100<>p_amount THEN RETURN false; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_lines)e WHERE jsonb_typeof(e) IS DISTINCT FROM 'object'
    OR coalesce(e->>'product_id','') !~ '^[a-f0-9-]{36}$'
    OR (nullif(e->>'variant_id','') IS NOT NULL AND e->>'variant_id' !~ '^[a-f0-9-]{36}$')
    OR coalesce(e->>'quantity','') !~ '^[1-9][0-9]{0,2}$'
    OR coalesce(e->>'unit_price','') !~ '^[0-9]+(\.[0-9]{1,2})?$') THEN RETURN false; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_lines)e WHERE (e->>'quantity')::integer>100 OR (e->>'unit_price')::numeric>10000000) THEN RETURN false; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_lines)e GROUP BY e->>'product_id',e->>'variant_id' HAVING count(*)>1) THEN RETURN false; END IF;
  RETURN (SELECT sum((e->>'quantity')::integer*(e->>'unit_price')::numeric) FROM jsonb_array_elements(p_lines)e)=p_subtotal;
END;
$$;
REVOKE ALL ON FUNCTION public.storvo_payment_snapshot_valid(jsonb,numeric,numeric,integer) FROM PUBLIC,anon,authenticated;

-- Isolated rehearsal materializes an order, payment and stock movements in
-- dedicated test tables. There are no references to real order/customer rows.
CREATE TABLE public.storvo_test_finalized_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE REFERENCES public.storvo_cart_payment_test(reference) ON DELETE RESTRICT,
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'paid' CHECK(status='paid'),
  subtotal numeric NOT NULL,
  fee numeric NOT NULL,
  total numeric NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK(total=subtotal+fee)
);
CREATE TABLE public.storvo_test_finalized_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.storvo_test_finalized_orders(id) ON DELETE CASCADE,
  product_id uuid NOT NULL,
  variant_id uuid,
  quantity integer NOT NULL CHECK(quantity>0),
  unit_price numeric NOT NULL CHECK(unit_price>=0),
  stock_before integer,
  stock_after integer,
  CHECK((stock_before IS NULL AND stock_after IS NULL) OR (stock_before IS NOT NULL AND stock_after IS NOT NULL AND stock_after>=0 AND stock_after=stock_before-quantity))
);
CREATE TABLE public.storvo_test_finalized_payments (
  order_id uuid PRIMARY KEY REFERENCES public.storvo_test_finalized_orders(id) ON DELETE CASCADE,
  provider_transaction_id text NOT NULL UNIQUE,
  amount_kobo integer NOT NULL,
  currency text NOT NULL CHECK(currency='NGN'),
  mode text NOT NULL CHECK(mode='test'),
  status text NOT NULL CHECK(status='success'),
  verified_at timestamptz NOT NULL
);
ALTER TABLE public.storvo_test_finalized_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.storvo_test_finalized_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.storvo_test_finalized_payments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.storvo_test_finalized_orders,public.storvo_test_finalized_items,public.storvo_test_finalized_payments FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.storvo_test_finalized_orders,public.storvo_test_finalized_items,public.storvo_test_finalized_payments TO service_role;

CREATE FUNCTION public.storvo_finalize_test_cart(p_store_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  t public.storvo_cart_payment_test%ROWTYPE;
  o public.storvo_test_finalized_orders%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR p_store_id IS DISTINCT FROM '4e21f336-61e1-4baa-98ac-46800fb6956b'::uuid
    OR NOT EXISTS(SELECT 1 FROM public.stores WHERE id=p_store_id AND user_id=auth.uid() AND is_active) THEN RAISE EXCEPTION 'Sandbox unavailable'; END IF;
  SELECT * INTO t FROM public.storvo_cart_payment_test WHERE store_id=p_store_id AND created_by=auth.uid() FOR UPDATE;
  IF NOT FOUND OR t.status<>'verified' OR t.mode<>'test' OR t.provider_transaction_id IS NULL OR t.verified_at IS NULL THEN RAISE EXCEPTION 'Verified test payment required'; END IF;
  SELECT * INTO o FROM public.storvo_test_finalized_orders WHERE reference=t.reference;
  IF FOUND THEN RETURN jsonb_build_object('test_order_id',o.id,'status',o.status,'already_finalized',true,'total',o.total); END IF;
  IF NOT public.storvo_payment_snapshot_valid(t.lines,t.subtotal,t.fee,t.amount_kobo) THEN RAISE EXCEPTION 'Invalid test snapshot'; END IF;
  INSERT INTO public.storvo_test_finalized_orders(reference,store_id,subtotal,fee,total)
    VALUES(t.reference,t.store_id,t.subtotal,t.fee,t.amount_kobo/100.0) RETURNING * INTO o;
  INSERT INTO public.storvo_test_finalized_items(order_id,product_id,variant_id,quantity,unit_price,stock_before,stock_after)
    SELECT o.id,(e->>'product_id')::uuid,nullif(e->>'variant_id','')::uuid,(e->>'quantity')::integer,(e->>'unit_price')::numeric,(e->>'stock_before')::integer,(e->>'stock_after')::integer FROM jsonb_array_elements(t.lines)e;
  INSERT INTO public.storvo_test_finalized_payments(order_id,provider_transaction_id,amount_kobo,currency,mode,status,verified_at)
    VALUES(o.id,t.provider_transaction_id,t.amount_kobo,t.currency,'test','success',t.verified_at);
  RETURN jsonb_build_object('test_order_id',o.id,'status',o.status,'already_finalized',false,'total',o.total);
END;
$$;
REVOKE ALL ON FUNCTION public.storvo_finalize_test_cart(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_finalize_test_cart(uuid) TO authenticated;

-- Staged live finalizer. Intentionally no execute grant, live intent insert
-- grant, webhook or public API yet. Only a future reviewed provider-verification
-- service may be granted access. Test references are never accepted.
CREATE FUNCTION public.storvo_finalize_live_cart(
  p_reference text,p_provider_id text,p_amount_kobo integer,p_currency text,
  p_subaccount_code text,p_provider_subaccount_id text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  t public.storvo_live_payment_intents%ROWTYPE;
  p public.products%ROWTYPE;
  line record;
  affected integer;
  customer_id_value uuid;
  order_id_value uuid;
  order_number_value text;
BEGIN
  IF p_reference IS NULL OR p_reference !~ '^storvo-live-[a-f0-9]{32}$' OR p_provider_id IS NULL OR p_provider_id !~ '^[0-9]+$' THEN RAISE EXCEPTION 'Invalid live verification'; END IF;
  SELECT * INTO t FROM public.storvo_live_payment_intents WHERE reference=p_reference FOR UPDATE;
  IF NOT FOUND OR t.mode<>'live' OR t.amount_kobo IS DISTINCT FROM p_amount_kobo OR t.currency IS DISTINCT FROM p_currency
    OR t.subaccount_code IS DISTINCT FROM p_subaccount_code OR t.provider_subaccount_id IS DISTINCT FROM p_provider_subaccount_id
    OR (t.provider_transaction_id IS NOT NULL AND t.provider_transaction_id IS DISTINCT FROM p_provider_id) THEN RAISE EXCEPTION 'Payment details mismatch'; END IF;
  IF t.status='finalized' THEN RETURN jsonb_build_object('status','finalized','order_id',t.order_id,'already_finalized',true); END IF;
  IF t.status='paid_review' THEN RETURN jsonb_build_object('status','paid_review'); END IF;
  IF NOT EXISTS(SELECT 1 FROM public.storvo_live_checkout_gate WHERE store_id=t.store_id AND enabled) THEN RAISE EXCEPTION 'Live checkout not enabled'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.storvo_merchant_payment_accounts WHERE store_id=t.store_id AND mode='live' AND status='connected' AND subaccount_code=t.subaccount_code)
    OR NOT public.storvo_payment_snapshot_valid(t.lines,t.subtotal,t.fee,t.amount_kobo) THEN RAISE EXCEPTION 'Live payment requires review'; END IF;
  -- Persist provider evidence even when an inventory conflict prevents fulfilment.
  UPDATE public.storvo_live_payment_intents SET provider_transaction_id=p_provider_id,verified_at=now() WHERE reference=t.reference;
  BEGIN
    -- A subtransaction rolls back *all* stock and order changes on failure.
    FOR line IN SELECT (e->>'product_id')::uuid product_id,nullif(e->>'variant_id','')::uuid variant_id,(e->>'quantity')::integer qty
      FROM jsonb_array_elements(t.lines)e ORDER BY 1,2 LOOP
      SELECT * INTO p FROM public.products WHERE id=line.product_id AND store_id=t.store_id AND is_active FOR UPDATE;
      IF NOT FOUND OR p.product_type::text<>'physical' THEN RAISE EXCEPTION 'Item unavailable'; END IF;
      IF line.variant_id IS NOT NULL THEN
        IF NOT p.has_variants THEN RAISE EXCEPTION 'Option unavailable'; END IF;
        UPDATE public.product_variants SET stock_quantity=stock_quantity-line.qty
          WHERE id=line.variant_id AND product_id=p.id AND is_active AND stock_quantity>=line.qty;
        GET DIAGNOSTICS affected=ROW_COUNT;
        IF affected<>1 THEN RAISE EXCEPTION 'Variant stock unavailable'; END IF;
      ELSIF p.has_variants THEN RAISE EXCEPTION 'Missing option';
      ELSIF p.track_inventory THEN
        UPDATE public.products SET stock_quantity=stock_quantity-line.qty WHERE id=p.id AND stock_quantity>=line.qty;
        GET DIAGNOSTICS affected=ROW_COUNT;
        IF affected<>1 THEN RAISE EXCEPTION 'Stock unavailable'; END IF;
      END IF;
    END LOOP;
    IF length(trim(coalesce(t.customer->>'name',''))) NOT BETWEEN 1 AND 100
      OR length(trim(coalesce(t.customer->>'phone',''))) NOT BETWEEN 1 AND 20
      OR length(trim(coalesce(t.customer->>'email',''))) NOT BETWEEN 3 AND 255 THEN RAISE EXCEPTION 'Incomplete customer snapshot'; END IF;
    INSERT INTO public.customers(store_id,name,phone,email,address,city,state,variant_checkout_private)
      VALUES(t.store_id,trim(t.customer->>'name'),trim(t.customer->>'phone'),trim(t.customer->>'email'),
        nullif(trim(t.customer->>'address'),''),nullif(trim(t.customer->>'city'),''),nullif(trim(t.customer->>'state'),''),true) RETURNING id INTO customer_id_value;
    order_number_value:='ORD-'||upper(replace(gen_random_uuid()::text,'-',''));
    INSERT INTO public.orders(store_id,customer_id,order_number,subtotal,delivery_fee,total,status,delivery_address,city,state,
      variant_checkout_request_id,variant_checkout_fingerprint,variant_stock_applied_at,fulfilment_snapshot)
      VALUES(t.store_id,customer_id_value,order_number_value,t.subtotal,t.fee,t.amount_kobo/100.0,'paid',
        nullif(trim(t.customer->>'address'),''),nullif(trim(t.customer->>'city'),''),nullif(trim(t.customer->>'state'),''),
        t.request_id,md5(t.reference),now(),t.fulfilment) RETURNING id INTO order_id_value;
    INSERT INTO public.order_items(order_id,product_id,variant_id,quantity,unit_price,total,variant_snapshot)
      SELECT order_id_value,(e->>'product_id')::uuid,nullif(e->>'variant_id','')::uuid,(e->>'quantity')::integer,(e->>'unit_price')::numeric,
      (e->>'quantity')::integer*(e->>'unit_price')::numeric,
      jsonb_strip_nulls(jsonb_build_object('product_name',e->>'name','product_type','physical','options',e->'options'))
      FROM jsonb_array_elements(t.lines)e;
    INSERT INTO public.payments(order_id,store_id,amount,currency,status,paid_at,payment_channel,paystack_reference)
      VALUES(order_id_value,t.store_id,t.amount_kobo/100.0,t.currency,'success',now(),'paystack',t.reference);
    UPDATE public.storvo_live_payment_intents SET status='finalized',order_id=order_id_value WHERE reference=t.reference;
    RETURN jsonb_build_object('status','finalized','order_id',order_id_value,'order_number',order_number_value);
  EXCEPTION WHEN OTHERS THEN
    UPDATE public.storvo_live_payment_intents SET status='paid_review',review_reason='Fulfilment or database write requires reconciliation' WHERE reference=t.reference;
    RETURN jsonb_build_object('status','paid_review');
  END;
END;
$$;
REVOKE ALL ON FUNCTION public.storvo_finalize_live_cart(text,text,integer,text,text,text) FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
