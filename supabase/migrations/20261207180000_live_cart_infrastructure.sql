BEGIN;
ALTER TABLE public.storvo_live_payment_intents ADD COLUMN authorization_url text;
ALTER TABLE public.storvo_live_payment_intents ADD COLUMN platform_fee_kobo integer NOT NULL DEFAULT 0 CHECK(platform_fee_kobo>=0 AND platform_fee_kobo<=amount_kobo);
CREATE FUNCTION public.storvo_live_cart_ready(p_store_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
SELECT EXISTS(SELECT 1 FROM public.storvo_live_checkout_gate g JOIN public.stores s ON s.id=g.store_id
JOIN public.storvo_merchant_payment_accounts a ON a.store_id=s.id AND a.mode='live' AND a.status='connected'
WHERE g.store_id=p_store_id AND g.enabled AND s.is_active AND coalesce(s.storefront_config->'payment'->>'mode','manual')='both'
AND coalesce(s.storefront_config->>'businessModel',s.storefront_config->>'storefrontType','product')='product');
$$;
REVOKE ALL ON FUNCTION public.storvo_live_cart_ready(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_live_cart_ready(uuid) TO anon,authenticated,service_role;

CREATE FUNCTION public.storvo_create_live_cart_intent(
  p_store_id uuid,p_request_id uuid,p_reference text,p_subaccount text,p_provider_subaccount_id text,
  p_items jsonb,p_expected_total numeric,p_method text,p_customer jsonb,p_pickup_id text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  s public.stores%ROWTYPE;
  p public.products%ROWTYPE;
  v public.product_variants%ROWTYPE;
  result public.storvo_live_payment_intents%ROWTYPE;
  platform_fee integer;
  line record;
  unit_price numeric;
  simulated_stock integer;
  subtotal_amount numeric:=0;
  fee_amount numeric;
  total_amount numeric;
  lines jsonb:='[]'::jsonb;
  fulfilment jsonb;
BEGIN
  IF p_request_id IS NULL OR p_reference IS NULL OR p_reference !~ '^storvo-live-[a-f0-9]{32}$' THEN RAISE EXCEPTION 'Invalid request'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_store_id::text||':live-init',0));
  SELECT * INTO s FROM public.stores WHERE id=p_store_id AND is_active FOR SHARE;
  IF NOT FOUND OR NOT public.storvo_live_cart_ready(p_store_id) THEN RAISE EXCEPTION 'Online checkout unavailable'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.storvo_merchant_payment_accounts WHERE store_id=p_store_id AND mode='live' AND status='connected' AND subaccount_code=p_subaccount) THEN RAISE EXCEPTION 'Merchant account unavailable'; END IF;
  IF p_customer IS NULL OR jsonb_typeof(p_customer)<>'object' OR length(p_customer::text)>4000
    OR length(trim(coalesce(p_customer->>'name',''))) NOT BETWEEN 1 AND 100
    OR length(trim(coalesce(p_customer->>'phone',''))) NOT BETWEEN 1 AND 20
    OR length(regexp_replace(coalesce(p_customer->>'phone',''),'[^0-9]','','g')) NOT BETWEEN 7 AND 15
    OR length(trim(coalesce(p_customer->>'email',''))) NOT BETWEEN 3 AND 255
    OR coalesce(p_customer->>'email','') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    THEN RAISE EXCEPTION 'Complete customer details'; END IF;
  IF p_method='delivery' AND (length(trim(coalesce(p_customer->>'address',''))) NOT BETWEEN 1 AND 255
    OR length(trim(coalesce(p_customer->>'city',''))) NOT BETWEEN 1 AND 100 OR length(trim(coalesce(p_customer->>'state',''))) NOT BETWEEN 1 AND 100)
    THEN RAISE EXCEPTION 'Complete delivery details'; END IF;
  IF EXISTS(SELECT 1 FROM public.storvo_live_payment_intents WHERE store_id=p_store_id AND request_id=p_request_id) THEN RAISE EXCEPTION 'Checkout already exists; resume existing payment'; END IF;
  IF (SELECT count(*) FROM public.storvo_live_payment_intents WHERE store_id=p_store_id AND created_at>now()-interval '1 hour')>=200
    OR (SELECT count(*) FROM public.storvo_live_payment_intents WHERE store_id=p_store_id AND lower(customer->>'email')=lower(p_customer->>'email') AND created_at>now()-interval '1 hour')>=10 THEN RAISE EXCEPTION 'Please wait before another checkout'; END IF;
  IF p_items IS NULL OR jsonb_typeof(p_items) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Invalid cart'; END IF;
  IF jsonb_array_length(p_items) NOT BETWEEN 1 AND 30 OR length(p_items::text)>16000 THEN RAISE EXCEPTION 'Unsupported cart size'; END IF;
  IF p_expected_total IS NULL OR p_expected_total<1 OR p_expected_total>10000000 OR p_expected_total<>round(p_expected_total,2) THEN RAISE EXCEPTION 'Invalid total'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_items)e WHERE jsonb_typeof(e)<>'object' OR coalesce(e->>'product_id','')='' OR coalesce(e->>'quantity','')!~'^[1-9][0-9]{0,2}$') THEN RAISE EXCEPTION 'Invalid cart item'; END IF;
  FOR line IN SELECT (e->>'product_id')::uuid product_id,nullif(e->>'variant_id','')::uuid variant_id,sum((e->>'quantity')::integer)::integer qty
    FROM jsonb_array_elements(p_items)e GROUP BY 1,2 ORDER BY 1,2 LOOP
    IF line.qty>100 THEN RAISE EXCEPTION 'Quantity limit exceeded'; END IF;
    SELECT * INTO p FROM public.products WHERE id=line.product_id AND store_id=p_store_id AND is_active FOR SHARE;
    IF NOT FOUND OR p.product_type::text<>'physical' THEN RAISE EXCEPTION 'Online checkout currently accepts active physical products only'; END IF;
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
    fulfilment:=public.storvo_fulfilment_quote(p_store_id,p_method,p_customer->>'state',p_customer->>'city',p_pickup_id,subtotal_amount);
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
  platform_fee:=CASE WHEN EXISTS(SELECT 1 FROM public.subscriptions b WHERE b.store_id=p_store_id AND b.plan='pro' AND b.is_active AND b.expires_at>now()) THEN 0 ELSE round(total_amount)::integer END;
  INSERT INTO public.storvo_live_payment_intents(store_id,request_id,reference,subaccount_code,provider_subaccount_id,amount_kobo,subtotal,fee,lines,fulfilment,customer,platform_fee_kobo)
    VALUES(p_store_id,p_request_id,p_reference,p_subaccount,p_provider_subaccount_id,(total_amount*100)::integer,subtotal_amount,fee_amount,lines,fulfilment,
      jsonb_build_object('name',trim(p_customer->>'name'),'phone',trim(p_customer->>'phone'),'email',trim(p_customer->>'email'),'address',CASE WHEN p_method='delivery' THEN trim(p_customer->>'address') END,'city',CASE WHEN p_method='delivery' THEN trim(p_customer->>'city') END,'state',CASE WHEN p_method='delivery' THEN trim(p_customer->>'state') END),platform_fee)
    RETURNING * INTO result;
  RETURN to_jsonb(result);
END;
$$;
REVOKE ALL ON FUNCTION public.storvo_create_live_cart_intent(uuid,uuid,text,text,text,jsonb,numeric,text,jsonb,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_create_live_cart_intent(uuid,uuid,text,text,text,jsonb,numeric,text,jsonb,text) TO service_role;

CREATE FUNCTION public.storvo_save_live_cart_checkout(p_reference text,p_checkout_url text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF p_checkout_url IS NULL OR p_checkout_url !~ '^https://checkout\.paystack\.com/[A-Za-z0-9_-]+$' THEN RETURN false; END IF;
  UPDATE public.storvo_live_payment_intents SET authorization_url=p_checkout_url WHERE reference=p_reference AND status='pending' AND authorization_url IS NULL;
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION public.storvo_save_live_cart_checkout(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_save_live_cart_checkout(text,text) TO service_role;

-- A disabled store prevents new charges, but must not block finalization
-- of a previously initialized and subsequently verified transaction.
CREATE OR REPLACE FUNCTION public.storvo_finalize_live_cart(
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
  IF NOT public.storvo_payment_snapshot_valid(t.lines,t.subtotal,t.fee,t.amount_kobo) THEN RAISE EXCEPTION 'Live payment snapshot requires review'; END IF;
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
REVOKE ALL ON FUNCTION public.storvo_finalize_live_cart(text,text,integer,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_finalize_live_cart(text,text,integer,text,text,text) TO service_role;
COMMIT;
