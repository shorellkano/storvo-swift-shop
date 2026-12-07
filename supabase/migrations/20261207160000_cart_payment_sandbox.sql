BEGIN;
CREATE TABLE public.storvo_cart_payment_test (
  store_id uuid PRIMARY KEY REFERENCES public.stores(id) ON DELETE CASCADE,
  created_by uuid NOT NULL,
  reference text NOT NULL UNIQUE CHECK(reference ~ '^storvo-cart-test-[a-f0-9]{32}$'),
  mode text NOT NULL DEFAULT 'test' CHECK(mode='test'),
  amount_kobo integer NOT NULL CHECK(amount_kobo BETWEEN 100 AND 1000000000),
  currency text NOT NULL DEFAULT 'NGN' CHECK(currency='NGN'),
  subaccount_code text NOT NULL CHECK(subaccount_code ~ '^ACCT_[A-Za-z0-9]+$'),
  provider_subaccount_id text NOT NULL CHECK(provider_subaccount_id ~ '^[0-9]+$'),
  subtotal numeric NOT NULL,
  fee numeric NOT NULL,
  lines jsonb NOT NULL,
  fulfilment jsonb NOT NULL,
  status text NOT NULL DEFAULT 'initializing' CHECK(status IN ('initializing','pending','verified','review')),
  authorization_url text,
  provider_transaction_id text UNIQUE,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK(amount_kobo=(subtotal+fee)*100),
  CHECK(status<>'verified' OR (provider_transaction_id IS NOT NULL AND verified_at IS NOT NULL))
);
ALTER TABLE public.storvo_cart_payment_test ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.storvo_cart_payment_test FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.storvo_cart_payment_test TO service_role;

-- Service-only: authoritative pricing and a snapshot of hypothetical inventory.
-- No order, customer, payment, subscription or inventory write occurs.
CREATE FUNCTION public.storvo_reserve_cart_payment_test(
  p_store_id uuid,p_owner uuid,p_reference text,p_subaccount text,p_provider_subaccount_id text,
  p_items jsonb,p_expected_total numeric,p_method text,p_state text,p_city text,p_pickup_id text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  s public.stores%ROWTYPE;
  p public.products%ROWTYPE;
  v public.product_variants%ROWTYPE;
  result public.storvo_cart_payment_test%ROWTYPE;
  line record;
  unit_price numeric;
  simulated_stock integer;
  subtotal_amount numeric:=0;
  fee_amount numeric;
  total_amount numeric;
  lines jsonb:='[]'::jsonb;
  fulfilment jsonb;
BEGIN
  IF p_store_id IS DISTINCT FROM '4e21f336-61e1-4baa-98ac-46800fb6956b'::uuid THEN RAISE EXCEPTION 'Sandbox store unavailable'; END IF;
  SELECT * INTO s FROM public.stores WHERE id=p_store_id AND user_id=p_owner AND is_active FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Store unavailable'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.storvo_payment_test_ledger WHERE store_id=p_store_id AND status='verified')
    OR NOT EXISTS(SELECT 1 FROM public.storvo_merchant_payment_accounts WHERE store_id=p_store_id AND mode='test' AND status='connected' AND subaccount_code=p_subaccount)
    THEN RAISE EXCEPTION 'Complete isolated payment test first'; END IF;
  IF p_items IS NULL OR jsonb_typeof(p_items) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Invalid cart'; END IF;
  IF jsonb_array_length(p_items) NOT BETWEEN 1 AND 30 OR length(p_items::text)>16000 THEN RAISE EXCEPTION 'Unsupported cart size'; END IF;
  IF p_expected_total IS NULL OR p_expected_total<1 OR p_expected_total>10000000 OR p_expected_total<>round(p_expected_total,2) THEN RAISE EXCEPTION 'Invalid total'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_items)e WHERE jsonb_typeof(e)<>'object' OR coalesce(e->>'product_id','')='' OR coalesce(e->>'quantity','')!~'^[1-9][0-9]{0,2}$') THEN RAISE EXCEPTION 'Invalid cart item'; END IF;
  FOR line IN SELECT (e->>'product_id')::uuid product_id,nullif(e->>'variant_id','')::uuid variant_id,sum((e->>'quantity')::integer)::integer qty
    FROM jsonb_array_elements(p_items)e GROUP BY 1,2 ORDER BY 1,2 LOOP
    IF line.qty>100 THEN RAISE EXCEPTION 'Quantity limit exceeded'; END IF;
    SELECT * INTO p FROM public.products WHERE id=line.product_id AND store_id=p_store_id AND is_active FOR SHARE;
    IF NOT FOUND OR p.product_type::text<>'physical' THEN RAISE EXCEPTION 'This sandbox accepts active physical products only'; END IF;
    simulated_stock:=NULL;
    IF p.has_variants THEN
      SELECT * INTO v FROM public.product_variants WHERE id=line.variant_id AND product_id=p.id AND is_active FOR SHARE;
      IF NOT FOUND OR coalesce(v.stock_quantity,0)<line.qty THEN RAISE EXCEPTION 'Selected variant unavailable or out of stock'; END IF;
      unit_price:=coalesce(v.price_override,p.price);
      simulated_stock:=v.stock_quantity;
    ELSE
      IF line.variant_id IS NOT NULL THEN RAISE EXCEPTION 'Invalid product option'; END IF;
      IF p.track_inventory THEN
        IF coalesce(p.stock_quantity,0)<line.qty THEN RAISE EXCEPTION 'Product out of stock'; END IF;
        simulated_stock:=p.stock_quantity;
      END IF;
      unit_price:=p.price;
    END IF;
    IF unit_price IS NULL OR unit_price<0 OR unit_price>10000000 OR unit_price<>round(unit_price,2) THEN RAISE EXCEPTION 'Invalid price'; END IF;
    lines:=lines||jsonb_build_array(jsonb_build_object('product_id',p.id,'name',p.name,'variant_id',line.variant_id,
      'options',CASE WHEN p.has_variants THEN coalesce(v.option_values,jsonb_build_object('Size',v.size::text,'Colour',v.color_name)) ELSE NULL END,
      'quantity',line.qty,'unit_price',unit_price,'stock_before',simulated_stock,'stock_after',CASE WHEN simulated_stock IS NOT NULL THEN simulated_stock-line.qty END));
    subtotal_amount:=subtotal_amount+unit_price*line.qty;
  END LOOP;
  IF public.storvo_advanced_fulfilment_active(p_store_id) THEN
    fulfilment:=public.storvo_fulfilment_quote(p_store_id,p_method,p_state,p_city,p_pickup_id,subtotal_amount);
    IF fulfilment->'available' IS DISTINCT FROM 'true'::jsonb THEN RAISE EXCEPTION 'Select available fulfilment'; END IF;
    fee_amount:=(fulfilment->>'fee')::numeric;
  ELSE
    IF p_method IS DISTINCT FROM 'delivery' THEN RAISE EXCEPTION 'Select delivery'; END IF;
    fee_amount:=coalesce(s.delivery_fee,0);
    fulfilment:=jsonb_build_object('method','delivery','label','Flat delivery','fee',fee_amount);
  END IF;
  IF fee_amount IS NULL OR fee_amount<0 OR fee_amount>10000000 OR fee_amount<>round(fee_amount,2) THEN RAISE EXCEPTION 'Invalid delivery fee'; END IF;
  total_amount:=subtotal_amount+fee_amount;
  IF total_amount IS DISTINCT FROM p_expected_total OR total_amount<1 OR total_amount>10000000 THEN RAISE EXCEPTION 'Cart price changed; review the checkout'; END IF;
  INSERT INTO public.storvo_cart_payment_test(store_id,created_by,reference,subaccount_code,provider_subaccount_id,amount_kobo,subtotal,fee,lines,fulfilment)
    VALUES(p_store_id,p_owner,p_reference,p_subaccount,p_provider_subaccount_id,(total_amount*100)::integer,subtotal_amount,fee_amount,lines,fulfilment)
    RETURNING * INTO result;
  RETURN to_jsonb(result);
END;
$$;
REVOKE ALL ON FUNCTION public.storvo_reserve_cart_payment_test(uuid,uuid,text,text,text,jsonb,numeric,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_reserve_cart_payment_test(uuid,uuid,text,text,text,jsonb,numeric,text,text,text,text) TO service_role;
COMMIT;
