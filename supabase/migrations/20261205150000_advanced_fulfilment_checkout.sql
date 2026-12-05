BEGIN;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS fulfilment_snapshot jsonb;

CREATE OR REPLACE FUNCTION public.storvo_advanced_fulfilment_active(p_store_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.stores s WHERE s.id=p_store_id AND s.is_active AND s.storefront_config->'fulfilment'->>'mode'='advanced' AND s.storefront_config->'fulfilment'->'checkoutEnabled'='true'::jsonb AND coalesce(s.storefront_config->>'businessModel',s.storefront_config->>'storefrontType','product')='product');
$$;
REVOKE ALL ON FUNCTION public.storvo_advanced_fulfilment_active(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_advanced_fulfilment_active(uuid) TO anon,authenticated;

-- Public quote gives only merchant-configured rates and public pickup information.
-- The checkout transaction calls it again with its authoritative product subtotal.
CREATE OR REPLACE FUNCTION public.storvo_fulfilment_quote(p_store_id uuid,p_method text,p_state text,p_city text,p_pickup_id text,p_subtotal numeric)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE
  cfg jsonb;
  delivery jsonb;
  pickup_cfg jsonb;
  chosen jsonb;
  rate numeric;
  original_rate numeric;
  threshold numeric;
  state_key text;
  city_key text;
BEGIN
  IF p_subtotal IS NULL OR p_subtotal<0 OR p_subtotal>1000000000000 OR p_subtotal::text IN ('NaN','Infinity','-Infinity') THEN RETURN jsonb_build_object('available',false,'reason','Invalid subtotal'); END IF;
  IF NOT public.storvo_advanced_fulfilment_active(p_store_id) THEN RETURN jsonb_build_object('available',false,'reason','Advanced checkout unavailable'); END IF;
  SELECT s.storefront_config->'fulfilment' INTO cfg FROM public.stores s WHERE s.id=p_store_id AND s.is_active AND coalesce(s.storefront_config->'payment'->>'mode','manual') IN ('manual','both');
  IF NOT FOUND THEN RETURN jsonb_build_object('available',false,'reason','Manual checkout unavailable'); END IF;
  IF p_method='pickup' THEN
    pickup_cfg:=cfg->'pickup';
    IF pickup_cfg->'enabled' IS DISTINCT FROM 'true'::jsonb OR jsonb_typeof(pickup_cfg->'locations') IS DISTINCT FROM 'array' THEN RETURN jsonb_build_object('available',false,'reason','Pickup unavailable'); END IF;
    SELECT l INTO chosen FROM jsonb_array_elements(pickup_cfg->'locations') l WHERE l->>'id'=p_pickup_id AND length(trim(coalesce(l->>'name',''))) BETWEEN 1 AND 100 AND length(trim(coalesce(l->>'address',''))) BETWEEN 1 AND 255 LIMIT 1;
    IF NOT FOUND THEN RETURN jsonb_build_object('available',false,'reason','Select a pickup location'); END IF;
    RETURN jsonb_build_object('available',true,'method','pickup','fee',0,'label',chosen->>'name','pickup',jsonb_build_object('id',chosen->>'id','name',chosen->>'name','address',chosen->>'address','state',chosen->>'state','city',chosen->>'city','hours',chosen->>'hours','instructions',chosen->>'instructions'));
  END IF;
  IF p_method IS DISTINCT FROM 'delivery' THEN RETURN jsonb_build_object('available',false,'reason','Select delivery or pickup'); END IF;
  delivery:=cfg->'delivery';
  IF delivery->'enabled' IS DISTINCT FROM 'true'::jsonb THEN RETURN jsonb_build_object('available',false,'reason','Delivery unavailable'); END IF;
  state_key:=lower(regexp_replace(trim(coalesce(p_state,'')),'\s+',' ','g'));
  city_key:=lower(regexp_replace(trim(coalesce(p_city,'')),'\s+',' ','g'));
  IF state_key NOT IN ('abia','adamawa','akwa ibom','anambra','bauchi','bayelsa','benue','borno','cross river','delta','ebonyi','edo','ekiti','enugu','fct abuja','gombe','imo','jigawa','kaduna','kano','katsina','kebbi','kogi','kwara','lagos','nasarawa','niger','ogun','ondo','osun','oyo','plateau','rivers','sokoto','taraba','yobe','zamfara') OR length(city_key) NOT BETWEEN 1 AND 100 THEN RETURN jsonb_build_object('available',false,'reason','Select a state and enter your town or area'); END IF;
  IF jsonb_typeof(delivery->'zones')='array' THEN
    SELECT z INTO chosen FROM jsonb_array_elements(delivery->'zones') z WHERE lower(trim(z->>'state'))=state_key AND jsonb_typeof(z->'cities')='array'
      AND (z->'cities'='[]'::jsonb OR EXISTS(SELECT 1 FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(z->'cities')='array' THEN z->'cities' ELSE '[]'::jsonb END) c WHERE lower(regexp_replace(trim(c),'\s+',' ','g'))=city_key))
      ORDER BY CASE WHEN z->'cities'='[]'::jsonb THEN 1 ELSE 0 END,z->>'id' LIMIT 1;
  END IF;
  IF chosen IS NULL AND delivery->'nationwide'->'enabled'='true'::jsonb THEN chosen:=delivery->'nationwide'||jsonb_build_object('name','Nationwide delivery'); END IF;
  IF chosen IS NULL THEN RETURN jsonb_build_object('available',false,'reason','No delivery to this area'); END IF;
  IF jsonb_typeof(chosen->'fee') IS DISTINCT FROM 'number' THEN RETURN jsonb_build_object('available',false,'reason','Delivery rate unavailable'); END IF;
  rate:=(chosen->>'fee')::numeric;
  IF rate<0 OR rate>1000000000 OR rate<>round(rate,2) THEN RETURN jsonb_build_object('available',false,'reason','Delivery rate unavailable'); END IF;
  original_rate:=rate;
  IF jsonb_typeof(delivery->'freeThreshold')='number' THEN threshold:=(delivery->>'freeThreshold')::numeric; IF threshold>0 AND p_subtotal>=threshold THEN rate:=0; END IF; END IF;
  RETURN jsonb_build_object('available',true,'method','delivery','fee',rate,'originalFee',original_rate,'label',coalesce(chosen->>'name','Delivery'),'estimate',chosen->>'estimate','freeDelivery',original_rate>0 AND rate=0);
END;
$$;
REVOKE ALL ON FUNCTION public.storvo_fulfilment_quote(uuid,text,text,text,text,numeric) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_fulfilment_quote(uuid,text,text,text,text,numeric) TO anon,authenticated;

-- Require the transactional route for stores that explicitly activate advanced checkout.
DROP POLICY IF EXISTS fulfilment_checkout_order_insert ON public.orders;
CREATE POLICY fulfilment_checkout_order_insert ON public.orders AS RESTRICTIVE FOR INSERT TO anon,authenticated
  WITH CHECK (fulfilment_snapshot IS NULL AND NOT public.storvo_advanced_fulfilment_active(store_id));
DROP POLICY IF EXISTS fulfilment_checkout_order_update ON public.orders;
CREATE POLICY fulfilment_checkout_order_update ON public.orders AS RESTRICTIVE FOR UPDATE TO anon,authenticated
  USING (fulfilment_snapshot IS NULL) WITH CHECK (fulfilment_snapshot IS NULL);

CREATE OR REPLACE FUNCTION public.storvo_create_variant_manual_order(
  p_store_id uuid, p_request_id uuid, p_customer jsonb, p_items jsonb, p_expected_total numeric
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  s public.stores%ROWTYPE;
  p public.products%ROWTYPE;
  v public.product_variants%ROWTYPE;
  existing public.orders%ROWTYPE;
  line record;
  line_price numeric;
  subtotal_amount numeric := 0;
  fee numeric;
  total_amount numeric;
  customer_id_value uuid;
  order_id_value uuid;
  order_number_value text;
  lines jsonb := '[]'::jsonb;
  has_variant boolean := false;
  request_fingerprint text;
BEGIN
  IF p_store_id IS NULL OR p_request_id IS NULL OR p_expected_total IS NULL OR p_expected_total < 0 OR p_expected_total::text IN ('NaN','Infinity','-Infinity') THEN
    RAISE EXCEPTION 'Invalid checkout request';
  END IF;
  IF p_customer IS NULL OR jsonb_typeof(p_customer) <> 'object' OR p_items IS NULL OR jsonb_typeof(p_items) <> 'array' THEN
    RAISE EXCEPTION 'Invalid checkout details';
  END IF;
  IF jsonb_array_length(p_items) NOT BETWEEN 1 AND 30 THEN RAISE EXCEPTION 'Unsupported cart size'; END IF;
  IF length(p_items::text)>16000 OR length(p_customer::text)>4000 OR length(regexp_replace(coalesce(p_customer->>'phone',''),'[^0-9]','','g')) NOT BETWEEN 7 AND 15 THEN RAISE EXCEPTION 'Invalid checkout details'; END IF;
  IF length(trim(coalesce(p_customer->>'name',''))) NOT BETWEEN 1 AND 100
    OR length(trim(coalesce(p_customer->>'phone',''))) NOT BETWEEN 1 AND 20
    OR length(coalesce(p_customer->>'email','')) > 255
    OR length(trim(coalesce(p_customer->>'address',''))) NOT BETWEEN 1 AND 255
    OR length(trim(coalesce(p_customer->>'city',''))) NOT BETWEEN 1 AND 100
    OR length(trim(coalesce(p_customer->>'state',''))) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Complete the delivery details';
  END IF;

  -- Serialize identical request IDs to make retries idempotent.
  request_fingerprint := md5(jsonb_build_array(p_customer,p_items,p_expected_total)::text);
  PERFORM pg_advisory_xact_lock(hashtextextended(p_store_id::text || ':' || p_request_id::text, 0));
  SELECT * INTO existing FROM public.orders WHERE store_id=p_store_id AND variant_checkout_request_id=p_request_id;
  IF FOUND THEN
    IF existing.variant_checkout_fingerprint IS DISTINCT FROM request_fingerprint THEN RAISE EXCEPTION 'Checkout request changed'; END IF;
    RETURN jsonb_build_object('order_id',existing.id,'order_number',existing.order_number,'total',existing.total,'status',existing.status);
  END IF;
  SELECT * INTO s FROM public.stores WHERE id=p_store_id AND is_active=true FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Store unavailable'; END IF;
  IF coalesce(s.storefront_config->'payment'->>'mode','manual') NOT IN ('manual','both') THEN RAISE EXCEPTION 'Manual payment unavailable'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_store_id::text || ':phone:' || regexp_replace(p_customer->>'phone','[^0-9]','','g'), 0));
  IF (SELECT count(*) FROM public.customers c WHERE c.store_id=p_store_id AND c.variant_checkout_private AND regexp_replace(coalesce(c.phone,''),'[^0-9]','','g')=regexp_replace(p_customer->>'phone','[^0-9]','','g') AND c.created_at>now()-interval '1 hour') >= 6 THEN RAISE EXCEPTION 'Please wait before placing another order'; END IF;
  IF public.storvo_advanced_fulfilment_active(p_store_id) THEN RAISE EXCEPTION 'Please use the updated checkout'; END IF;
  fee := coalesce(s.delivery_fee,0);
  IF fee < 0 OR fee::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'Invalid delivery fee'; END IF;

  -- No client-supplied price, stock, status or snapshot is trusted.
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_items) e WHERE jsonb_typeof(e) <> 'object' OR coalesce(e->>'product_id','')='' OR coalesce(e->>'quantity','') !~ '^[1-9][0-9]{0,2}$') THEN
    RAISE EXCEPTION 'Invalid cart item';
  END IF;
  FOR line IN
    SELECT (e->>'product_id')::uuid AS product_id, nullif(e->>'variant_id','')::uuid AS variant_id, sum((e->>'quantity')::integer)::integer AS qty
    FROM jsonb_array_elements(p_items) e GROUP BY 1,2 ORDER BY 1,2
  LOOP
    IF line.qty > 100 THEN RAISE EXCEPTION 'Quantity limit exceeded'; END IF;
    SELECT * INTO p FROM public.products WHERE id=line.product_id AND store_id=p_store_id AND is_active=true FOR UPDATE;
    IF NOT FOUND OR p.product_type::text <> 'physical' THEN RAISE EXCEPTION 'Product unavailable'; END IF;
    IF p.has_variants THEN
      IF line.variant_id IS NULL THEN RAISE EXCEPTION 'Select a product option'; END IF;
      SELECT * INTO v FROM public.product_variants WHERE id=line.variant_id AND product_id=p.id AND is_active=true FOR UPDATE;
      IF NOT FOUND OR v.stock_quantity < line.qty THEN RAISE EXCEPTION 'Selected option is unavailable or out of stock'; END IF;
      line_price := coalesce(v.price_override,p.price);
      has_variant := true;
      lines := lines || jsonb_build_array(jsonb_build_object('product_id',p.id,'variant_id',v.id,'quantity',line.qty,'unit_price',line_price,
        'variant_snapshot',jsonb_build_object('product_name',p.name,'options',coalesce(v.option_values,jsonb_build_object('Size',v.size::text,'Colour',v.color_name)),'sku',v.sku,'colour_hex',v.color_hex)));
    ELSE
      IF line.variant_id IS NOT NULL THEN RAISE EXCEPTION 'Invalid product option'; END IF;
      IF p.track_inventory AND coalesce(p.stock_quantity,0) < line.qty THEN RAISE EXCEPTION 'Product is out of stock'; END IF;
      line_price := p.price;
      lines := lines || jsonb_build_array(jsonb_build_object('product_id',p.id,'quantity',line.qty,'unit_price',line_price,'variant_snapshot',jsonb_build_object('product_name',p.name)));
    END IF;
    IF line_price IS NULL OR line_price < 0 OR line_price::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'Invalid product price'; END IF;
    subtotal_amount := subtotal_amount + line_price * line.qty;
  END LOOP;
  IF NOT has_variant THEN RAISE EXCEPTION 'Variant checkout requires a selected variant'; END IF;
  total_amount := subtotal_amount + fee;
  IF total_amount <> p_expected_total THEN RAISE EXCEPTION 'Cart price changed; review your selection'; END IF;

  INSERT INTO public.customers(store_id,name,phone,email,address,city,state,variant_checkout_private)
  VALUES(p_store_id,trim(p_customer->>'name'),trim(p_customer->>'phone'),nullif(trim(p_customer->>'email'),''),trim(p_customer->>'address'),trim(p_customer->>'city'),trim(p_customer->>'state'),true)
  RETURNING id INTO customer_id_value;
  order_number_value := 'ORD-' || upper(replace(gen_random_uuid()::text,'-',''));
  INSERT INTO public.orders(store_id,customer_id,order_number,subtotal,delivery_fee,total,status,delivery_address,city,state,variant_checkout_request_id,variant_checkout_fingerprint)
  VALUES(p_store_id,customer_id_value,order_number_value,subtotal_amount,fee,total_amount,'pending',trim(p_customer->>'address'),trim(p_customer->>'city'),trim(p_customer->>'state'),p_request_id,request_fingerprint)
  RETURNING id INTO order_id_value;
  INSERT INTO public.order_items(order_id,product_id,variant_id,quantity,unit_price,total,variant_snapshot)
  SELECT order_id_value,(e->>'product_id')::uuid,nullif(e->>'variant_id','')::uuid,(e->>'quantity')::integer,(e->>'unit_price')::numeric,(e->>'quantity')::integer*(e->>'unit_price')::numeric,e->'variant_snapshot'
  FROM jsonb_array_elements(lines) e;
  INSERT INTO public.payments(order_id,store_id,amount,status) VALUES(order_id_value,p_store_id,total_amount,'pending');
  -- Pending manual orders do not reserve inventory or mark payment successful.
  RETURN jsonb_build_object('order_id',order_id_value,'order_number',order_number_value,'total',total_amount,'status','pending');
END;
$$;

REVOKE ALL ON FUNCTION public.storvo_create_variant_manual_order(uuid,uuid,jsonb,jsonb,numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_create_variant_manual_order(uuid,uuid,jsonb,jsonb,numeric) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.storvo_create_fulfilment_manual_order(
  p_store_id uuid, p_request_id uuid, p_customer jsonb, p_items jsonb, p_expected_total numeric, p_method text, p_pickup_id text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  s public.stores%ROWTYPE;
  p public.products%ROWTYPE;
  v public.product_variants%ROWTYPE;
  existing public.orders%ROWTYPE;
  line record;
  line_price numeric;
  subtotal_amount numeric := 0;
  fee numeric;
  total_amount numeric;
  customer_id_value uuid;
  order_id_value uuid;
  order_number_value text;
  lines jsonb := '[]'::jsonb;
  has_variant boolean := false;
  request_fingerprint text;
  fulfilment jsonb;
BEGIN
  IF p_method IS NULL OR p_method NOT IN ('delivery','pickup') THEN RAISE EXCEPTION 'Select delivery or pickup'; END IF;
  IF p_store_id IS NULL OR p_request_id IS NULL OR p_expected_total IS NULL OR p_expected_total < 0 OR p_expected_total::text IN ('NaN','Infinity','-Infinity') THEN
    RAISE EXCEPTION 'Invalid checkout request';
  END IF;
  IF p_customer IS NULL OR jsonb_typeof(p_customer) <> 'object' OR p_items IS NULL OR jsonb_typeof(p_items) <> 'array' THEN
    RAISE EXCEPTION 'Invalid checkout details';
  END IF;
  IF jsonb_array_length(p_items) NOT BETWEEN 1 AND 30 THEN RAISE EXCEPTION 'Unsupported cart size'; END IF;
  IF length(p_items::text)>16000 OR length(p_customer::text)>4000 OR length(regexp_replace(coalesce(p_customer->>'phone',''),'[^0-9]','','g')) NOT BETWEEN 7 AND 15 THEN RAISE EXCEPTION 'Invalid checkout details'; END IF;
  IF length(trim(coalesce(p_customer->>'name',''))) NOT BETWEEN 1 AND 100
    OR length(trim(coalesce(p_customer->>'phone',''))) NOT BETWEEN 1 AND 20
    OR length(coalesce(p_customer->>'email','')) > 255
    OR (p_method='delivery' AND (length(trim(coalesce(p_customer->>'address',''))) NOT BETWEEN 1 AND 255 OR length(trim(coalesce(p_customer->>'city',''))) NOT BETWEEN 1 AND 100 OR length(trim(coalesce(p_customer->>'state',''))) NOT BETWEEN 1 AND 100)) THEN
    RAISE EXCEPTION 'Complete the delivery details';
  END IF;

  -- Serialize identical request IDs to make retries idempotent.
  request_fingerprint := md5(jsonb_build_array(p_customer,p_items,p_expected_total,p_method,p_pickup_id)::text);
  PERFORM pg_advisory_xact_lock(hashtextextended(p_store_id::text || ':' || p_request_id::text, 0));
  SELECT * INTO existing FROM public.orders WHERE store_id=p_store_id AND variant_checkout_request_id=p_request_id;
  IF FOUND THEN
    IF existing.variant_checkout_fingerprint IS DISTINCT FROM request_fingerprint THEN RAISE EXCEPTION 'Checkout request changed'; END IF;
    RETURN jsonb_build_object('order_id',existing.id,'order_number',existing.order_number,'total',existing.total,'status',existing.status,'fulfilment',existing.fulfilment_snapshot);
  END IF;
  SELECT * INTO s FROM public.stores WHERE id=p_store_id AND is_active=true FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Store unavailable'; END IF;
  IF coalesce(s.storefront_config->'payment'->>'mode','manual') NOT IN ('manual','both') THEN RAISE EXCEPTION 'Manual payment unavailable'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_store_id::text || ':phone:' || regexp_replace(p_customer->>'phone','[^0-9]','','g'), 0));
  IF (SELECT count(*) FROM public.customers c WHERE c.store_id=p_store_id AND c.variant_checkout_private AND regexp_replace(coalesce(c.phone,''),'[^0-9]','','g')=regexp_replace(p_customer->>'phone','[^0-9]','','g') AND c.created_at>now()-interval '1 hour') >= 6 THEN RAISE EXCEPTION 'Please wait before placing another order'; END IF;
  IF NOT public.storvo_advanced_fulfilment_active(p_store_id) THEN RAISE EXCEPTION 'Advanced checkout unavailable'; END IF;

  -- No client-supplied price, stock, status or snapshot is trusted.
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_items) e WHERE jsonb_typeof(e) <> 'object' OR coalesce(e->>'product_id','')='' OR coalesce(e->>'quantity','') !~ '^[1-9][0-9]{0,2}$') THEN
    RAISE EXCEPTION 'Invalid cart item';
  END IF;
  FOR line IN
    SELECT (e->>'product_id')::uuid AS product_id, nullif(e->>'variant_id','')::uuid AS variant_id, sum((e->>'quantity')::integer)::integer AS qty
    FROM jsonb_array_elements(p_items) e GROUP BY 1,2 ORDER BY 1,2
  LOOP
    IF line.qty > 100 THEN RAISE EXCEPTION 'Quantity limit exceeded'; END IF;
    SELECT * INTO p FROM public.products WHERE id=line.product_id AND store_id=p_store_id AND is_active=true FOR UPDATE;
    IF NOT FOUND OR p.product_type::text <> 'physical' THEN RAISE EXCEPTION 'Product unavailable'; END IF;
    IF p.has_variants THEN
      IF line.variant_id IS NULL THEN RAISE EXCEPTION 'Select a product option'; END IF;
      SELECT * INTO v FROM public.product_variants WHERE id=line.variant_id AND product_id=p.id AND is_active=true FOR UPDATE;
      IF NOT FOUND OR v.stock_quantity < line.qty THEN RAISE EXCEPTION 'Selected option is unavailable or out of stock'; END IF;
      line_price := coalesce(v.price_override,p.price);
      has_variant := true;
      lines := lines || jsonb_build_array(jsonb_build_object('product_id',p.id,'variant_id',v.id,'quantity',line.qty,'unit_price',line_price,
        'variant_snapshot',jsonb_build_object('product_name',p.name,'options',coalesce(v.option_values,jsonb_build_object('Size',v.size::text,'Colour',v.color_name)),'sku',v.sku,'colour_hex',v.color_hex)));
    ELSE
      IF line.variant_id IS NOT NULL THEN RAISE EXCEPTION 'Invalid product option'; END IF;
      IF p.track_inventory AND coalesce(p.stock_quantity,0) < line.qty THEN RAISE EXCEPTION 'Product is out of stock'; END IF;
      line_price := p.price;
      lines := lines || jsonb_build_array(jsonb_build_object('product_id',p.id,'quantity',line.qty,'unit_price',line_price,'variant_snapshot',jsonb_build_object('product_name',p.name)));
    END IF;
    IF line_price IS NULL OR line_price < 0 OR line_price::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'Invalid product price'; END IF;
    subtotal_amount := subtotal_amount + line_price * line.qty;
  END LOOP;
  fulfilment := public.storvo_fulfilment_quote(p_store_id,p_method,p_customer->>'state',p_customer->>'city',p_pickup_id,subtotal_amount);
  IF NOT coalesce((fulfilment->>'available')::boolean,false) THEN RAISE EXCEPTION 'Delivery or pickup unavailable'; END IF;
  fee := (fulfilment->>'fee')::numeric;
  total_amount := subtotal_amount + fee;
  IF total_amount <> p_expected_total THEN RAISE EXCEPTION 'Cart price changed; review your selection'; END IF;

  INSERT INTO public.customers(store_id,name,phone,email,address,city,state,variant_checkout_private)
  VALUES(p_store_id,trim(p_customer->>'name'),trim(p_customer->>'phone'),nullif(trim(p_customer->>'email'),''),CASE WHEN p_method='delivery' THEN trim(p_customer->>'address') ELSE NULL END,CASE WHEN p_method='delivery' THEN trim(p_customer->>'city') ELSE NULL END,CASE WHEN p_method='delivery' THEN trim(p_customer->>'state') ELSE NULL END,true)
  RETURNING id INTO customer_id_value;
  order_number_value := 'ORD-' || upper(replace(gen_random_uuid()::text,'-',''));
  INSERT INTO public.orders(store_id,customer_id,order_number,subtotal,delivery_fee,total,status,delivery_address,city,state,variant_checkout_request_id,variant_checkout_fingerprint,fulfilment_snapshot)
  VALUES(p_store_id,customer_id_value,order_number_value,subtotal_amount,fee,total_amount,'pending',CASE WHEN p_method='delivery' THEN trim(p_customer->>'address') ELSE NULL END,CASE WHEN p_method='delivery' THEN trim(p_customer->>'city') ELSE NULL END,CASE WHEN p_method='delivery' THEN trim(p_customer->>'state') ELSE NULL END,p_request_id,request_fingerprint,fulfilment)
  RETURNING id INTO order_id_value;
  INSERT INTO public.order_items(order_id,product_id,variant_id,quantity,unit_price,total,variant_snapshot)
  SELECT order_id_value,(e->>'product_id')::uuid,nullif(e->>'variant_id','')::uuid,(e->>'quantity')::integer,(e->>'unit_price')::numeric,(e->>'quantity')::integer*(e->>'unit_price')::numeric,e->'variant_snapshot'
  FROM jsonb_array_elements(lines) e;
  INSERT INTO public.payments(order_id,store_id,amount,status) VALUES(order_id_value,p_store_id,total_amount,'pending');
  -- Pending manual orders do not reserve inventory or mark payment successful.
  RETURN jsonb_build_object('order_id',order_id_value,'order_number',order_number_value,'total',total_amount,'status','pending','fulfilment',fulfilment);
END;
$$;

REVOKE ALL ON FUNCTION public.storvo_create_fulfilment_manual_order(uuid,uuid,jsonb,jsonb,numeric,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_create_fulfilment_manual_order(uuid,uuid,jsonb,jsonb,numeric,text,text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.storvo_confirm_variant_manual_order(p_order_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  o public.orders%ROWTYPE;
  p public.products%ROWTYPE;
  line record;
  affected integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  SELECT * INTO o FROM public.orders WHERE id=p_order_id AND variant_checkout_request_id IS NOT NULL FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS (SELECT 1 FROM public.stores s WHERE s.id=o.store_id AND s.user_id=auth.uid()) THEN RAISE EXCEPTION 'Order unavailable'; END IF;
  IF o.variant_stock_applied_at IS NOT NULL AND o.status::text IN ('paid','processing','shipped','delivered') THEN
    RETURN jsonb_build_object('order_id',o.id,'status',o.status);
  END IF;
  IF o.status::text <> 'pending' OR o.variant_stock_applied_at IS NOT NULL THEN RAISE EXCEPTION 'Order cannot be confirmed'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.order_items WHERE order_id=o.id) OR (o.fulfilment_snapshot IS NULL AND NOT EXISTS(SELECT 1 FROM public.order_items WHERE order_id=o.id AND variant_id IS NOT NULL)) OR EXISTS(SELECT 1 FROM public.order_items WHERE order_id=o.id AND variant_id IS NULL AND variant_snapshot ? 'options') OR (SELECT coalesce(sum(total),0) FROM public.order_items WHERE order_id=o.id) <> o.subtotal THEN RAISE EXCEPTION 'Order items changed'; END IF;
  FOR line IN SELECT product_id,variant_id,sum(quantity)::integer AS qty FROM public.order_items WHERE order_id=o.id GROUP BY 1,2 ORDER BY 1,2 LOOP
    SELECT * INTO p FROM public.products WHERE id=line.product_id AND store_id=o.store_id FOR UPDATE;
    IF NOT FOUND OR line.qty <= 0 THEN RAISE EXCEPTION 'Invalid order item'; END IF;
    IF line.variant_id IS NOT NULL THEN
      UPDATE public.product_variants SET stock_quantity=stock_quantity-line.qty WHERE id=line.variant_id AND product_id=p.id AND stock_quantity>=line.qty;
      GET DIAGNOSTICS affected=ROW_COUNT;
      IF affected <> 1 THEN RAISE EXCEPTION 'Insufficient variant stock'; END IF;
    ELSIF p.has_variants THEN RAISE EXCEPTION 'Missing variant';
    ELSIF p.track_inventory THEN
      UPDATE public.products SET stock_quantity=stock_quantity-line.qty WHERE id=p.id AND stock_quantity>=line.qty;
      GET DIAGNOSTICS affected=ROW_COUNT;
      IF affected <> 1 THEN RAISE EXCEPTION 'Insufficient product stock'; END IF;
    END IF;
  END LOOP;
  UPDATE public.payments SET status='success',paid_at=now(),payment_channel='manual' WHERE order_id=o.id AND store_id=o.store_id AND status='pending' AND amount=o.total;
  GET DIAGNOSTICS affected=ROW_COUNT;
  IF affected <> 1 THEN RAISE EXCEPTION 'Payment record unavailable'; END IF;
  UPDATE public.orders SET status='paid',variant_stock_applied_at=now() WHERE id=o.id;
  RETURN jsonb_build_object('order_id',o.id,'status','paid');
END;
$$;
REVOKE ALL ON FUNCTION public.storvo_confirm_variant_manual_order(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_confirm_variant_manual_order(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.storvo_variant_order_status(p_order_number text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
SELECT jsonb_build_object('order_number',o.order_number,'status',o.status,'created_at',o.created_at,'updated_at',o.updated_at,'subtotal',o.subtotal,'delivery_fee',o.delivery_fee,'total',o.total,'variant_checkout_private',true,'fulfilment_snapshot',o.fulfilment_snapshot,
  'stores',jsonb_build_object('name',s.name,'slug',s.slug,'whatsapp_number',s.whatsapp_number,'brand_color',s.brand_color,'logo_url',s.logo_url),
  'order_items',coalesce((SELECT jsonb_agg(jsonb_build_object('quantity',i.quantity,'unit_price',i.unit_price,'total',i.total,'variant_snapshot',jsonb_build_object('product_name',i.variant_snapshot->>'product_name','options',i.variant_snapshot->'options'),'products',jsonb_build_object('name',i.variant_snapshot->>'product_name','product_type','physical'))) FROM public.order_items i WHERE i.order_id=o.id),'[]'::jsonb))
FROM public.orders o JOIN public.stores s ON s.id=o.store_id
WHERE o.variant_checkout_request_id IS NOT NULL AND o.order_number=p_order_number AND p_order_number ~ '^ORD-[0-9A-F]{32}$';
$$;
REVOKE ALL ON FUNCTION public.storvo_variant_order_status(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_variant_order_status(text) TO anon,authenticated;

COMMIT;
