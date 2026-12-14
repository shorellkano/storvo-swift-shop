BEGIN;
SET LOCAL lock_timeout='5s';

-- Financial writes are backend-only. Partner dashboards may still read
-- their existing data; payout requests are paused pending reconciliation.
ALTER POLICY affiliate_payouts_insert_own ON public.affiliate_payouts TO service_role;
CREATE POLICY storvo_affiliate_payout_client_insert_guard ON public.affiliate_payouts
  AS RESTRICTIVE FOR INSERT TO anon,authenticated WITH CHECK(false);
CREATE POLICY storvo_affiliate_commission_client_insert_guard ON public.affiliate_commissions
  AS RESTRICTIVE FOR INSERT TO anon,authenticated WITH CHECK(false);
CREATE POLICY storvo_agency_commission_client_insert_guard ON public.agency_commissions
  AS RESTRICTIVE FOR INSERT TO anon,authenticated WITH CHECK(false);
CREATE POLICY storvo_affiliate_commission_client_update_guard ON public.affiliate_commissions
  AS RESTRICTIVE FOR UPDATE TO anon,authenticated USING(false) WITH CHECK(false);
CREATE POLICY storvo_agency_commission_client_update_guard ON public.agency_commissions
  AS RESTRICTIVE FOR UPDATE TO anon,authenticated USING(false) WITH CHECK(false);
CREATE POLICY storvo_affiliate_payout_client_update_guard ON public.affiliate_payouts
  AS RESTRICTIVE FOR UPDATE TO anon,authenticated USING(false) WITH CHECK(false);
CREATE POLICY storvo_affiliate_commission_client_delete_guard ON public.affiliate_commissions
  AS RESTRICTIVE FOR DELETE TO anon,authenticated USING(false);
CREATE POLICY storvo_agency_commission_client_delete_guard ON public.agency_commissions
  AS RESTRICTIVE FOR DELETE TO anon,authenticated USING(false);
CREATE POLICY storvo_affiliate_payout_client_delete_guard ON public.affiliate_payouts
  AS RESTRICTIVE FOR DELETE TO anon,authenticated USING(false);
CREATE POLICY storvo_agency_financial_update_guard ON public.agencies
  AS RESTRICTIVE FOR UPDATE TO anon,authenticated USING(false) WITH CHECK(false);
CREATE POLICY storvo_agency_application_update_guard ON public.agency_applications
  AS RESTRICTIVE FOR UPDATE TO anon,authenticated USING(false) WITH CHECK(false);

CREATE FUNCTION public.storvo_my_verified_email()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT lower(email) FROM auth.users WHERE id=auth.uid() AND email_confirmed_at IS NOT NULL
$$;
REVOKE ALL ON FUNCTION public.storvo_my_verified_email() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_my_verified_email() TO authenticated;

-- Existing anonymous applications remain accepted, but the client cannot
-- set a different commission rate, status, link owner or signup timestamp.
CREATE POLICY storvo_affiliate_signup_guard ON public.affiliates
  AS RESTRICTIVE FOR INSERT TO anon,authenticated
  WITH CHECK (commission_rate=30 AND status='active' AND
    (user_id IS NULL OR user_id=auth.uid()));
CREATE FUNCTION public.storvo_guard_affiliate_profile()
RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
  IF current_user NOT IN ('anon','authenticated') THEN RETURN NEW; END IF;
  IF TG_OP='INSERT' THEN
    NEW.created_at:=now();
    IF NEW.user_id IS NOT NULL AND
      (NEW.user_id IS DISTINCT FROM auth.uid() OR lower(NEW.email) IS DISTINCT FROM public.storvo_my_verified_email()) THEN
      RAISE EXCEPTION 'Use your verified account email';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.email IS DISTINCT FROM OLD.email
      OR NEW.username IS DISTINCT FROM OLD.username OR NEW.status IS DISTINCT FROM OLD.status
      OR NEW.commission_rate IS DISTINCT FROM OLD.commission_rate OR NEW.created_at IS DISTINCT FROM OLD.created_at
      THEN RAISE EXCEPTION 'Partner account change requires support'; END IF;
  IF OLD.user_id IS NULL THEN
    IF NEW.user_id IS DISTINCT FROM auth.uid() OR auth.uid() IS NULL OR lower(OLD.email) IS DISTINCT FROM public.storvo_my_verified_email()
      THEN RAISE EXCEPTION 'Verified matching account required'; END IF;
  ELSIF OLD.user_id IS DISTINCT FROM auth.uid() OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'Partner ownership cannot be changed';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.storvo_guard_affiliate_profile() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER storvo_guard_affiliate_profile BEFORE INSERT OR UPDATE ON public.affiliates
FOR EACH ROW EXECUTE FUNCTION public.storvo_guard_affiliate_profile();

-- Keep the existing onboarding flow compatible while binding referrals to
-- the signed-in owner. Attribution still requires operator review under V2.7F.
CREATE FUNCTION public.storvo_affiliate_referral_allowed(p_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT auth.uid() IS NOT NULL AND public.storvo_my_verified_email() IS NOT NULL
    AND EXISTS(SELECT 1 FROM public.affiliates a WHERE a.id=p_id AND a.status='active'
      AND a.user_id IS DISTINCT FROM auth.uid() AND lower(a.email) IS DISTINCT FROM public.storvo_my_verified_email())
$$;
CREATE FUNCTION public.storvo_agency_referral_allowed(p_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS(SELECT 1 FROM public.agencies a
      WHERE a.id=p_id AND a.is_active AND a.user_id<>auth.uid())
$$;
REVOKE ALL ON FUNCTION public.storvo_affiliate_referral_allowed(uuid),public.storvo_agency_referral_allowed(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_affiliate_referral_allowed(uuid),public.storvo_agency_referral_allowed(uuid) TO authenticated;
CREATE POLICY storvo_affiliate_referral_insert_guard ON public.affiliate_referrals
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL AND referred_user_id=auth.uid()
    AND NOT converted_to_pro AND converted_at IS NULL
    AND public.storvo_affiliate_referral_allowed(affiliate_id));
CREATE POLICY storvo_agency_referral_insert_guard ON public.agency_referrals
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL
    AND EXISTS(SELECT 1 FROM public.stores s WHERE s.id=store_id AND s.user_id=auth.uid())
    AND public.storvo_agency_referral_allowed(agency_id));
CREATE POLICY storvo_affiliate_referral_anon_guard ON public.affiliate_referrals AS RESTRICTIVE FOR INSERT TO anon WITH CHECK(false);
CREATE POLICY storvo_agency_referral_anon_guard ON public.agency_referrals AS RESTRICTIVE FOR INSERT TO anon WITH CHECK(false);
CREATE POLICY storvo_agency_application_insert_guard ON public.agency_applications
  AS RESTRICTIVE FOR INSERT TO anon,authenticated
  WITH CHECK (status='pending' AND admin_notes IS NULL AND (user_id IS NULL OR user_id=auth.uid()));
CREATE FUNCTION public.storvo_guard_referral_dates()
RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
  IF current_user IN ('anon','authenticated') THEN
    IF TG_TABLE_NAME='affiliate_referrals' THEN
      NEW.signup_date:=now();
      NEW.has_trial:=false;
    ELSE NEW.created_at:=now();
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.storvo_guard_referral_dates() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER storvo_guard_affiliate_date BEFORE INSERT ON public.affiliate_referrals
FOR EACH ROW EXECUTE FUNCTION public.storvo_guard_referral_dates();
CREATE TRIGGER storvo_guard_agency_date BEFORE INSERT ON public.agency_referrals
FOR EACH ROW EXECUTE FUNCTION public.storvo_guard_referral_dates();
CREATE UNIQUE INDEX storvo_one_affiliate_referral_per_user ON public.affiliate_referrals(referred_user_id) WHERE referred_user_id IS NOT NULL;

-- Safe public lookup endpoints for the future frontend privacy cutover.
CREATE FUNCTION public.storvo_lookup_affiliate(p_username text)
RETURNS TABLE(id uuid,username text,status text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT a.id,a.username,a.status FROM public.affiliates a
    WHERE length(p_username)<=80 AND a.username=lower(trim(p_username)) AND a.status='active'
$$;
CREATE FUNCTION public.storvo_lookup_agency(p_slug text)
RETURNS TABLE(id uuid) LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT a.id FROM public.agencies a WHERE length(p_slug)<=80 AND a.slug=lower(trim(p_slug)) AND a.is_active
$$;
REVOKE ALL ON FUNCTION public.storvo_lookup_affiliate(text),public.storvo_lookup_agency(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_lookup_affiliate(text),public.storvo_lookup_agency(text) TO anon,authenticated;
COMMIT;
