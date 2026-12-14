-- DO NOT RUN until a compatible frontend is deployed and smoke-tested.
BEGIN;
SET LOCAL lock_timeout='5s';
-- The public referral routes must use the field-limited lookup RPCs.
ALTER POLICY affiliates_select_all ON public.affiliates TO authenticated
  USING (user_id=auth.uid() OR (user_id IS NULL AND lower(email)=public.storvo_my_verified_email()));
ALTER POLICY affiliates_update_own ON public.affiliates TO authenticated
  USING (user_id=auth.uid() OR (user_id IS NULL AND lower(email)=public.storvo_my_verified_email()))
  WITH CHECK (user_id=auth.uid());
ALTER POLICY agencies_select_public ON public.agencies TO authenticated USING(user_id=auth.uid());
CREATE POLICY storvo_affiliate_private_read ON public.affiliates AS RESTRICTIVE FOR SELECT TO authenticated
  USING(user_id=auth.uid() OR (user_id IS NULL AND lower(email)=public.storvo_my_verified_email()));
CREATE POLICY storvo_affiliate_anon_read_guard ON public.affiliates AS RESTRICTIVE FOR SELECT TO anon USING(false);
CREATE POLICY storvo_agency_private_read ON public.agencies AS RESTRICTIVE FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE POLICY storvo_agency_anon_read_guard ON public.agencies AS RESTRICTIVE FOR SELECT TO anon USING(false);
COMMIT;
