BEGIN;
CREATE FUNCTION public.storvo_quicklaunch_import(
  p_store_id uuid, p_kind text, p_rows jsonb
) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  v_store public.stores%ROWTYPE;
  v_model text;
  v_type public.products.product_type%TYPE;
  v_pricing public.services.pricing_type%TYPE;
  v_limit integer;
  v_count integer;
  v_row jsonb;
  v_name text;
  v_slug text;
  v_description text;
  v_price_text text;
  v_price numeric;
  v_names text[] := ARRAY[]::text[];
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in as the store owner'; END IF;
  SELECT * INTO v_store FROM public.stores
    WHERE id=p_store_id AND user_id=auth.uid() AND is_active FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Store unavailable'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.subscriptions
    WHERE store_id=p_store_id AND plan='pro' AND is_active AND expires_at>now()) THEN
    RAISE EXCEPTION 'An active Pro subscription is required';
  END IF;
  v_model := coalesce(
    nullif(v_store.storefront_config->>'businessModel',''),
    nullif(v_store.storefront_config->>'storefrontType',''),
    nullif(v_store.storefront_config->>'fulfilmentType',''),
    nullif(v_store.storefront_config->'storefront'->>'type',''),
    nullif(v_store.storefront_config->'storefront'->>'mode',''),
    CASE WHEN v_store.storefront_config->>'industryKey'='services' THEN 'service' ELSE 'product' END);
  IF v_model='service' OR v_store.storefront_config->>'fulfilmentType'='service' THEN
    IF p_kind IS DISTINCT FROM 'services' THEN RAISE EXCEPTION 'Use the services importer'; END IF;
    v_limit:=10;
  ELSE
    IF p_kind IS DISTINCT FROM 'products' THEN RAISE EXCEPTION 'Use the product importer'; END IF;
    v_limit:=20;
    IF v_model='digital' OR v_store.storefront_config->>'fulfilmentType'='digital' THEN v_type:='digital';
    ELSE v_type:='physical'; END IF;
  END IF;
  IF p_rows IS NULL OR jsonb_typeof(p_rows) IS DISTINCT FROM 'array' OR octet_length(p_rows::text)>200000 THEN
    RAISE EXCEPTION 'Invalid catalogue payload';
  END IF;
  v_count:=jsonb_array_length(p_rows);
  IF v_count<1 OR v_count>v_limit THEN RAISE EXCEPTION 'Invalid import batch size'; END IF;
  IF p_kind='products' AND ((SELECT count(*) FROM public.products WHERE store_id=p_store_id)+v_count)>500 THEN
    RAISE EXCEPTION 'This batch exceeds the product limit';
  END IF;
  FOR v_row IN SELECT value FROM jsonb_array_elements(p_rows) LOOP
    IF jsonb_typeof(v_row) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Invalid catalogue row'; END IF;
    v_name:=trim(coalesce(v_row->>'name',''));
    v_description:=trim(coalesce(v_row->>'description',''));
    v_price_text:=trim(coalesce(v_row->>'price',''));
    IF length(v_name)<1 OR length(v_name)>120 OR length(v_description)>4000 THEN
      RAISE EXCEPTION 'Invalid name or description';
    END IF;
    IF lower(v_name)=ANY(v_names) OR
       (p_kind='products' AND EXISTS (SELECT 1 FROM public.products WHERE store_id=p_store_id AND lower(trim(name))=lower(v_name))) OR
       (p_kind='services' AND EXISTS (SELECT 1 FROM public.services WHERE store_id=p_store_id AND lower(trim(name))=lower(v_name))) THEN
      RAISE EXCEPTION 'Duplicate catalogue item: %',v_name;
    END IF;
    v_names:=array_append(v_names,lower(v_name));
    IF p_kind='services' THEN
      IF coalesce(v_row->>'pricing_type','') NOT IN ('fixed','from','quote') THEN RAISE EXCEPTION 'Invalid service pricing'; END IF;
      v_pricing:=v_row->>'pricing_type';
    ELSE v_pricing:='fixed'; END IF;
    IF p_kind='services' AND v_pricing='quote' THEN
      IF v_price_text<>'' THEN RAISE EXCEPTION 'Leave quote price blank'; END IF;
      v_price:=NULL;
    ELSE
      IF v_price_text !~ '^[0-9]{1,8}(\.[0-9]{1,2})?$' THEN RAISE EXCEPTION 'Invalid NGN price'; END IF;
      v_price:=v_price_text::numeric;
      IF v_price<=0 THEN RAISE EXCEPTION 'Price must be positive'; END IF;
    END IF;
    v_slug:=coalesce(nullif(trim(both '-' FROM left(regexp_replace(lower(v_name),'[^a-z0-9]+','-','g'),50)),''),'item')||'-'||replace(gen_random_uuid()::text,'-','');
    IF p_kind='products' THEN
      INSERT INTO public.products(store_id,name,slug,description,price,product_type,is_active,track_inventory,stock_quantity,digital_file_url,has_variants)
        VALUES(p_store_id,v_name,v_slug,nullif(v_description,''),v_price,v_type,false,false,0,NULL,false);
    ELSE
      INSERT INTO public.services(store_id,name,slug,description,pricing_type,price,cta_type,is_featured,is_active,display_order)
        VALUES(p_store_id,v_name,v_slug,nullif(v_description,''),v_pricing,v_price,'enquire',false,false,0);
    END IF;
  END LOOP;
  RETURN v_count;
END;
$$;
REVOKE ALL ON FUNCTION public.storvo_quicklaunch_import(uuid,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_quicklaunch_import(uuid,text,jsonb) TO authenticated;
COMMIT;
