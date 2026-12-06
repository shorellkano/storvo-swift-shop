BEGIN;
SET LOCAL lock_timeout = '5s';

-- Limit financial system operations to the backend. Service role and existing
-- database-owned triggers are the intended writers, not storefront clients.
ALTER POLICY affiliate_commissions_insert_service ON public.affiliate_commissions
  TO service_role;
ALTER POLICY affiliate_referrals_update_system ON public.affiliate_referrals
  TO service_role;

-- Existing owners may read their subscriptions. Initial free subscriptions are
-- permitted; activation/renewal/plan changes must be handled by the backend.
ALTER POLICY "Store owners can insert subscriptions" ON public.subscriptions
  TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.stores s WHERE s.id = subscriptions.store_id AND s.user_id = auth.uid())
    AND plan::text = 'free'
    AND is_active = true
    AND expires_at IS NULL
    AND paystack_subscription_code IS NULL
    AND paystack_customer_code IS NULL
    AND paystack_email IS NULL
  );
ALTER POLICY "Store owners can update subscriptions" ON public.subscriptions
  TO service_role;

-- Restrictive policies compose with existing bucket policies, blocking edits
-- and removal by unrelated authenticated users. Preserve other buckets.
DROP POLICY IF EXISTS storvo_media_owner_update ON storage.objects;
CREATE POLICY storvo_media_owner_update ON storage.objects AS RESTRICTIVE
  FOR UPDATE TO anon, authenticated
  USING (bucket_id NOT IN ('product-images','product-videos','digital-products') OR owner_id = auth.uid()::text)
  WITH CHECK (bucket_id NOT IN ('product-images','product-videos','digital-products') OR owner_id = auth.uid()::text);

DROP POLICY IF EXISTS storvo_media_owner_delete ON storage.objects;
CREATE POLICY storvo_media_owner_delete ON storage.objects AS RESTRICTIVE
  FOR DELETE TO anon, authenticated
  USING (bucket_id NOT IN ('product-images','product-videos','digital-products') OR owner_id = auth.uid()::text);

-- Public URL rendering does not require a broad SELECT policy in public buckets.
-- Verify the expected bucket visibility before replacing those policies.
DO $$
BEGIN
  IF (SELECT count(*) FROM storage.buckets WHERE id IN ('product-images','product-videos','service-images','store-gallery','store-logos') AND public) <> 5 THEN
    RAISE EXCEPTION 'Expected five public media buckets; review bucket configuration before applying';
  END IF;
END $$;

ALTER POLICY "Product images are publicly accessible" ON storage.objects
  TO authenticated USING (bucket_id = 'product-images' AND owner_id = auth.uid()::text);
ALTER POLICY product_videos_storage_public_read ON storage.objects
  TO authenticated USING (bucket_id = 'product-videos' AND owner_id = auth.uid()::text);
ALTER POLICY service_images_storage_public_read ON storage.objects
  TO authenticated USING (bucket_id = 'service-images' AND EXISTS (
    SELECT 1 FROM public.stores s WHERE s.id::text = split_part(storage.objects.name,'/',1) AND s.user_id = auth.uid()
  ));
ALTER POLICY "Authenticated users can view store-gallery uploads" ON storage.objects
  TO authenticated USING (bucket_id = 'store-gallery' AND owner_id = auth.uid()::text);
ALTER POLICY "Store logos are publicly accessible" ON storage.objects
  TO authenticated USING (bucket_id = 'store-logos' AND owner_id = auth.uid()::text);

-- Remove direct browser execution grants from confirmed trigger-only routines.
-- Do not touch intentional guest checkout or order status RPCs.
DO $$
DECLARE routine record;
BEGIN
  FOR routine IN
    SELECT p.proname, pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.prorettype='pg_catalog.trigger'::regtype
      AND p.proname IN ('convert_won_service_enquiry_to_client','handle_new_user','handle_pro_subscription_commission','sync_store_verification','update_updated_at_column')
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%I(%s) FROM PUBLIC, anon, authenticated', routine.proname,routine.args);
  END LOOP;
END $$;

COMMIT;
