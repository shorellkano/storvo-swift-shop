BEGIN;

INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('storvo-private-downloads', 'storvo-private-downloads', false, 26214400);

CREATE TABLE public.storvo_digital_assets (
  product_id uuid PRIMARY KEY REFERENCES public.products(id) ON DELETE CASCADE,
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  object_path text NOT NULL UNIQUE,
  filename text NOT NULL CHECK (length(filename) BETWEEN 1 AND 180),
  attached_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.storvo_digital_assets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.storvo_digital_assets FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.storvo_digital_assets TO service_role;

CREATE POLICY storvo_private_downloads_upload_guard ON storage.objects
AS RESTRICTIVE FOR INSERT TO anon, authenticated
WITH CHECK (bucket_id <> 'storvo-private-downloads' OR (
  auth.uid() IS NOT NULL
  AND split_part(name, '/', 1) = auth.uid()::text
  AND name ~ '^[a-f0-9-]{36}/[a-f0-9-]{36}/[a-f0-9-]{36}$'
  AND EXISTS (
    SELECT 1 FROM public.products p JOIN public.stores s ON s.id=p.store_id
    WHERE p.id::text=split_part(objects.name,'/',2) AND p.product_type::text='digital'
      AND s.user_id=auth.uid()
  )
));
CREATE POLICY storvo_private_downloads_upload ON storage.objects
FOR INSERT TO authenticated WITH CHECK (bucket_id='storvo-private-downloads');
CREATE POLICY storvo_private_downloads_read_guard ON storage.objects
AS RESTRICTIVE FOR SELECT TO anon, authenticated
USING (bucket_id <> 'storvo-private-downloads');
CREATE POLICY storvo_private_downloads_update_guard ON storage.objects
AS RESTRICTIVE FOR UPDATE TO anon, authenticated
USING (bucket_id <> 'storvo-private-downloads')
WITH CHECK (bucket_id <> 'storvo-private-downloads');
CREATE POLICY storvo_private_downloads_delete_guard ON storage.objects
AS RESTRICTIVE FOR DELETE TO anon, authenticated
USING (bucket_id <> 'storvo-private-downloads');

CREATE FUNCTION public.storvo_digital_asset_status(p_product_id uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT a.filename FROM public.storvo_digital_assets a
  JOIN public.stores s ON s.id=a.store_id
  WHERE a.product_id=p_product_id AND s.user_id=auth.uid();
$$;

CREATE FUNCTION public.storvo_attach_digital_asset(p_product_id uuid, p_object_path text, p_filename text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  owner_id uuid := auth.uid();
  selected_store uuid;
BEGIN
  SELECT p.store_id INTO selected_store
  FROM public.products p JOIN public.stores s ON s.id=p.store_id
  WHERE p.id=p_product_id AND p.product_type::text='digital' AND s.user_id=owner_id
  FOR SHARE OF p,s;
  IF selected_store IS NULL OR p_object_path IS NULL
      OR p_object_path !~ ('^'||owner_id::text||'/'||p_product_id::text||'/[a-f0-9-]{36}$')
      OR p_filename IS NULL OR length(trim(p_filename)) NOT BETWEEN 1 AND 180
      OR p_filename ~ '[[:cntrl:]/]' OR strpos(p_filename,chr(92))>0
      OR NOT EXISTS (
        SELECT 1 FROM storage.objects o WHERE o.bucket_id='storvo-private-downloads'
          AND o.name=p_object_path AND o.owner_id=owner_id::text
      ) THEN RAISE EXCEPTION 'Private file unavailable'; END IF;
  INSERT INTO public.storvo_digital_assets(product_id,store_id,object_path,filename)
  VALUES(p_product_id,selected_store,p_object_path,trim(p_filename))
  ON CONFLICT(product_id) DO UPDATE
  SET store_id=excluded.store_id, object_path=excluded.object_path,
      filename=excluded.filename, attached_at=now();
  RETURN trim(p_filename);
END;
$$;
REVOKE ALL ON FUNCTION public.storvo_digital_asset_status(uuid), public.storvo_attach_digital_asset(uuid,text,text)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_digital_asset_status(uuid), public.storvo_attach_digital_asset(uuid,text,text)
TO authenticated;
COMMIT;

