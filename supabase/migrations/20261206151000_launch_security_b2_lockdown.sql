-- APPLY ONLY AFTER UPDATED CHECKOUT AND ORDER STATUS FRONTEND IS DEPLOYED.
BEGIN;
SET LOCAL lock_timeout='5s';

-- All access decisions are based on the current authenticated user and active
-- membership, not a browser role or a supplied user ID.
CREATE OR REPLACE FUNCTION public.storvo_can_read_store_records(p_store_id uuid,p_financial boolean DEFAULT false)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND EXISTS (
   SELECT 1 FROM public.stores s WHERE s.id=p_store_id AND (
     s.user_id=auth.uid() OR EXISTS(SELECT 1 FROM public.team_members m WHERE m.store_id=s.id AND m.user_id=auth.uid() AND m.status='active' AND
      (m.role::text='admin' OR (NOT p_financial AND m.role::text IN ('customer_support','operations'))))
   )
 );
$$;
REVOKE ALL ON FUNCTION public.storvo_can_read_store_records(uuid,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_can_read_store_records(uuid,boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.storvo_order_detail_allowed(p_order_id uuid,p_legacy_only boolean)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT NOT p_legacy_only AND EXISTS(SELECT 1 FROM public.orders o WHERE o.id=p_order_id AND public.storvo_can_read_store_records(o.store_id,false));
$$;
REVOKE ALL ON FUNCTION public.storvo_order_detail_allowed(uuid,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_order_detail_allowed(uuid,boolean) TO authenticated;

-- Guest checkout creates private records through the transactional RPCs only.
DROP POLICY IF EXISTS "Anyone can create customers" ON public.customers;
DROP POLICY IF EXISTS customers_public_read ON public.customers;
DROP POLICY IF EXISTS variant_checkout_customers_read ON public.customers;
CREATE POLICY storvo_customers_team_read ON public.customers FOR SELECT TO authenticated USING(public.storvo_can_read_store_records(store_id,false));

DROP POLICY IF EXISTS "Anyone can create orders" ON public.orders;
DROP POLICY IF EXISTS "Anyone can view orders" ON public.orders;
DROP POLICY IF EXISTS orders_public_read ON public.orders;
DROP POLICY IF EXISTS variant_checkout_orders_read ON public.orders;
CREATE POLICY storvo_orders_team_read ON public.orders FOR SELECT TO authenticated USING(public.storvo_can_read_store_records(store_id,false));

DROP POLICY IF EXISTS "Anyone can create order items" ON public.order_items;
DROP POLICY IF EXISTS "Anyone can view order items" ON public.order_items;
DROP POLICY IF EXISTS order_items_public_read ON public.order_items;
DROP POLICY IF EXISTS variant_checkout_items_read ON public.order_items;
DROP POLICY IF EXISTS variant_checkout_items_insert ON public.order_items;
CREATE POLICY storvo_order_items_team_read ON public.order_items FOR SELECT TO authenticated USING(public.storvo_order_detail_allowed(order_id,false));

DROP POLICY IF EXISTS "Anyone can create payments" ON public.payments;
DROP POLICY IF EXISTS "Anyone can view payments" ON public.payments;
DROP POLICY IF EXISTS variant_checkout_payments_read ON public.payments;
DROP POLICY IF EXISTS variant_checkout_payments_insert ON public.payments;
CREATE POLICY storvo_payments_admin_read ON public.payments FOR SELECT TO authenticated USING(public.storvo_can_read_store_records(store_id,true));

-- Defence in depth: signed-out visitors have no direct access to these tables.
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.customers,public.orders,public.order_items,public.payments FROM anon;
-- Browser writes to orders/items/payments are not the authority for new sales.
REVOKE INSERT ON public.orders,public.order_items,public.payments FROM authenticated;
-- Owner customer management and existing order status policies remain in place.
COMMIT;
