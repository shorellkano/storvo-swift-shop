BEGIN;
SET LOCAL lock_timeout='5s';
-- Phase 1: server-priced manual orders for flat-fee physical and digital carts.
CREATE OR REPLACE FUNCTION public.storvo_create_standard_manual_order(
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
  has_physical boolean := false;
  fulfilment jsonb;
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
    OR length(coalesce(p_customer->>'email','')) > 255 THEN
    RAISE EXCEPTION 'Complete the delivery details';
  END IF;

  -- Serialize identical request IDs to make retries idempotent.
  request_fingerprint := md5(jsonb_build_array(p_customer,p_items,p_expected_total)::text);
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
    IF NOT FOUND OR p.product_type::text NOT IN ('physical','digital') THEN RAISE EXCEPTION 'Product unavailable'; END IF;
    IF p.product_type::text='physical' THEN has_physical:=true; END IF;
    IF p.has_variants THEN
      IF line.variant_id IS NULL THEN RAISE EXCEPTION 'Select a product option'; END IF;
      SELECT * INTO v FROM public.product_variants WHERE id=line.variant_id AND product_id=p.id AND is_active=true FOR UPDATE;
      IF NOT FOUND OR v.stock_quantity < line.qty THEN RAISE EXCEPTION 'Selected option is unavailable or out of stock'; END IF;
      line_price := coalesce(v.price_override,p.price);
      lines := lines || jsonb_build_array(jsonb_build_object('product_id',p.id,'variant_id',v.id,'quantity',line.qty,'unit_price',line_price,
        'variant_snapshot',jsonb_build_object('product_name',p.name,'product_type',p.product_type::text,'options',coalesce(v.option_values,jsonb_build_object('Size',v.size::text,'Colour',v.color_name)),'sku',v.sku,'colour_hex',v.color_hex)));
    ELSE
      IF line.variant_id IS NOT NULL THEN RAISE EXCEPTION 'Invalid product option'; END IF;
      IF p.product_type::text='physical' AND p.track_inventory AND coalesce(p.stock_quantity,0) < line.qty THEN RAISE EXCEPTION 'Product is out of stock'; END IF;
      line_price := p.price;
      lines := lines || jsonb_build_array(jsonb_build_object('product_id',p.id,'quantity',line.qty,'unit_price',line_price,'variant_snapshot',jsonb_build_object('product_name',p.name,'product_type',p.product_type::text)));
    END IF;
    IF line_price IS NULL OR line_price < 0 OR line_price::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'Invalid product price'; END IF;
    subtotal_amount := subtotal_amount + line_price * line.qty;
  END LOOP;
  IF has_physical THEN
    IF public.storvo_advanced_fulfilment_active(p_store_id) THEN RAISE EXCEPTION 'Please use advanced checkout'; END IF;
    IF length(trim(coalesce(p_customer->>'address',''))) NOT BETWEEN 1 AND 255 OR length(trim(coalesce(p_customer->>'city',''))) NOT BETWEEN 1 AND 100 OR length(trim(coalesce(p_customer->>'state',''))) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Complete delivery details'; END IF;
    fee:=coalesce(s.delivery_fee,0);
    IF fee<0 OR fee::text IN ('NaN','Infinity','-Infinity') OR fee<>round(fee,2) THEN RAISE EXCEPTION 'Invalid delivery fee'; END IF;
    fulfilment:=jsonb_build_object('method','delivery','label','Delivery','fee',fee,'available',true);
  ELSE
    fee:=0; fulfilment:=jsonb_build_object('method','digital','label','Digital fulfilment','fee',0,'available',true);
  END IF;
  total_amount := subtotal_amount + fee;
  IF total_amount <> p_expected_total THEN RAISE EXCEPTION 'Cart price changed; review your selection'; END IF;

  INSERT INTO public.customers(store_id,name,phone,email,address,city,state,variant_checkout_private)
  VALUES(p_store_id,trim(p_customer->>'name'),trim(p_customer->>'phone'),nullif(trim(p_customer->>'email'),''),CASE WHEN has_physical THEN trim(p_customer->>'address') ELSE NULL END,CASE WHEN has_physical THEN trim(p_customer->>'city') ELSE NULL END,CASE WHEN has_physical THEN trim(p_customer->>'state') ELSE NULL END,true)
  RETURNING id INTO customer_id_value;
  order_number_value := 'ORD-' || upper(replace(gen_random_uuid()::text,'-',''));
  INSERT INTO public.orders(store_id,customer_id,order_number,subtotal,delivery_fee,total,status,delivery_address,city,state,variant_checkout_request_id,variant_checkout_fingerprint,fulfilment_snapshot)
  VALUES(p_store_id,customer_id_value,order_number_value,subtotal_amount,fee,total_amount,'pending',CASE WHEN has_physical THEN trim(p_customer->>'address') ELSE NULL END,CASE WHEN has_physical THEN trim(p_customer->>'city') ELSE NULL END,CASE WHEN has_physical THEN trim(p_customer->>'state') ELSE NULL END,p_request_id,request_fingerprint,fulfilment)
  RETURNING id INTO order_id_value;
  INSERT INTO public.order_items(order_id,product_id,variant_id,quantity,unit_price,total,variant_snapshot)
  SELECT order_id_value,(e->>'product_id')::uuid,nullif(e->>'variant_id','')::uuid,(e->>'quantity')::integer,(e->>'unit_price')::numeric,(e->>'quantity')::integer*(e->>'unit_price')::numeric,e->'variant_snapshot'
  FROM jsonb_array_elements(lines) e;
  INSERT INTO public.payments(order_id,store_id,amount,status) VALUES(order_id_value,p_store_id,total_amount,'pending');
  -- Pending manual orders do not reserve inventory or mark payment successful.
  RETURN jsonb_build_object('order_id',order_id_value,'order_number',order_number_value,'total',total_amount,'status','pending','fulfilment',fulfilment);
END;
$$;

REVOKE ALL ON FUNCTION public.storvo_create_standard_manual_order(uuid,uuid,jsonb,jsonb,numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_create_standard_manual_order(uuid,uuid,jsonb,jsonb,numeric) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.storvo_variant_order_status(p_order_number text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
SELECT jsonb_build_object('order_number',o.order_number,'status',o.status,'created_at',o.created_at,'updated_at',o.updated_at,'subtotal',o.subtotal,'delivery_fee',o.delivery_fee,'total',o.total,'variant_checkout_private',true,'fulfilment_snapshot',o.fulfilment_snapshot,
  'stores',jsonb_build_object('name',s.name,'slug',s.slug,'whatsapp_number',s.whatsapp_number,'brand_color',s.brand_color,'logo_url',s.logo_url),
  'order_items',coalesce((SELECT jsonb_agg(jsonb_build_object('quantity',i.quantity,'unit_price',i.unit_price,'total',i.total,'variant_snapshot',jsonb_build_object('product_name',i.variant_snapshot->>'product_name','options',i.variant_snapshot->'options'),'products',jsonb_build_object('name',i.variant_snapshot->>'product_name','product_type',coalesce(i.variant_snapshot->>'product_type','physical')))) FROM public.order_items i WHERE i.order_id=o.id),'[]'::jsonb))
FROM public.orders o JOIN public.stores s ON s.id=o.store_id
WHERE o.variant_checkout_request_id IS NOT NULL AND o.order_number=p_order_number AND p_order_number ~ '^ORD-[0-9A-F]{32}$';
$$;
REVOKE ALL ON FUNCTION public.storvo_variant_order_status(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_variant_order_status(text) TO anon,authenticated;

COMMIT;

