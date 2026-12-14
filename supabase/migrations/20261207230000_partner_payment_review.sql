BEGIN;
SET LOCAL lock_timeout = '5s';
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM public.storvo_subscription_intents WHERE mode='live')
      OR EXISTS(SELECT 1 FROM public.storvo_live_checkout_gate WHERE enabled)
      OR EXISTS(SELECT 1 FROM public.storvo_live_payment_intents) THEN
    RAISE EXCEPTION 'Staged payment migration requires disabled live checkout and empty live ledgers';
  END IF;
END $$;

-- New payment-linked commission records coexist with old monthly records.
ALTER TABLE public.affiliate_commissions ADD COLUMN payment_reference text REFERENCES public.storvo_subscription_intents(reference);
ALTER TABLE public.agency_commissions ADD COLUMN payment_reference text REFERENCES public.storvo_subscription_intents(reference);
ALTER TABLE public.affiliate_commissions DROP CONSTRAINT affiliate_commissions_referral_id_period_month_key;
CREATE UNIQUE INDEX storvo_affiliate_legacy_month ON public.affiliate_commissions(referral_id,period_month) WHERE payment_reference IS NULL;
CREATE UNIQUE INDEX storvo_affiliate_payment ON public.affiliate_commissions(payment_reference) WHERE payment_reference IS NOT NULL;
CREATE UNIQUE INDEX storvo_agency_payment ON public.agency_commissions(payment_reference) WHERE payment_reference IS NOT NULL;
ALTER POLICY "agency_commissions_insert" ON public.agency_commissions TO service_role;

-- Preserve the legacy trigger for legacy subscriptions only, until cutover.
-- New prepaid subscriptions get a single payment-linked review entry instead.
CREATE OR REPLACE FUNCTION public.handle_pro_subscription_commission()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_agency_id uuid; v_rate numeric; v_amount numeric;
BEGIN
  IF NEW.billing_offer IN ('monthly','annual','launch_circle') THEN RETURN NEW; END IF;
  IF NEW.plan='pro' AND (TG_OP='INSERT' OR OLD.plan IS DISTINCT FROM 'pro') THEN
    SELECT ar.agency_id,a.commission_rate INTO v_agency_id,v_rate
    FROM public.agency_referrals ar JOIN public.agencies a ON a.id=ar.agency_id
    WHERE ar.store_id=NEW.store_id LIMIT 1;
    IF v_agency_id IS NOT NULL THEN
      v_amount:=5000*v_rate/100;
      INSERT INTO public.agency_commissions(agency_id,store_id,amount,subscription_period,status)
      VALUES(v_agency_id,NEW.store_id,v_amount,to_char(now(),'YYYY-MM'),'pending');
      UPDATE public.agencies SET total_earnings=total_earnings+v_amount,updated_at=now() WHERE id=v_agency_id;
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.handle_pro_subscription_commission() FROM PUBLIC,anon,authenticated;

ALTER TABLE public.storvo_subscription_intents ADD COLUMN provider_paid_at timestamptz;
CREATE TABLE public.storvo_partner_payment_review(
  reference text PRIMARY KEY REFERENCES public.storvo_subscription_intents(reference),
  store_id uuid NOT NULL REFERENCES public.stores(id),
  owner_id uuid NOT NULL,
  amount_kobo integer NOT NULL CHECK(amount_kobo>0),
  paid_at timestamptz NOT NULL,
  affiliate_referral_id uuid REFERENCES public.affiliate_referrals(id),
  agency_referral_id uuid REFERENCES public.agency_referrals(id),
  affiliate_eligible_count integer NOT NULL DEFAULT 0,
  agency_eligible boolean NOT NULL DEFAULT false,
  affiliate_amount_kobo integer NOT NULL,
  agency_amount_kobo integer NOT NULL,
  status text NOT NULL CHECK(status IN ('review','no_partner','approved_affiliate','approved_agency','declined')),
  review_note text,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.storvo_partner_payment_review ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.storvo_partner_payment_review FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.storvo_partner_payment_review TO service_role;

CREATE FUNCTION public.storvo_capture_partner_payment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE ar_count integer; ar_id uuid; ag_id uuid; ag_eligible boolean; paid timestamptz;
BEGIN
  IF NEW.mode<>'live' OR NEW.status<>'verified' OR OLD.status='verified' THEN RETURN NEW; END IF;
  IF NEW.provider_paid_at IS NULL THEN RAISE EXCEPTION 'Live payment timestamp required'; END IF;
  paid:=NEW.provider_paid_at;
  SELECT count(*), (array_agg(r.id ORDER BY r.id))[1] INTO ar_count,ar_id
  FROM public.affiliate_referrals r JOIN public.affiliates a ON a.id=r.affiliate_id
  WHERE r.referred_user_id=NEW.owner_id AND a.status='active'
    AND a.user_id IS DISTINCT FROM NEW.owner_id
    AND paid>=r.signup_date AND paid<r.signup_date+interval '1 year';
  SELECT r.id INTO ag_id FROM public.agency_referrals r JOIN public.agencies a ON a.id=r.agency_id
  WHERE r.store_id=NEW.store_id AND a.is_active AND a.user_id<>NEW.owner_id AND r.created_at<=paid;
  ag_eligible:=ag_id IS NOT NULL
    AND NOT EXISTS(SELECT 1 FROM public.agency_commissions WHERE store_id=NEW.store_id AND status<>'cancelled')
    AND NOT EXISTS(SELECT 1 FROM public.storvo_subscription_intents WHERE store_id=NEW.store_id AND mode='live' AND status='verified' AND reference<>NEW.reference);
  INSERT INTO public.storvo_partner_payment_review(reference,store_id,owner_id,amount_kobo,paid_at,
    affiliate_referral_id,agency_referral_id,affiliate_eligible_count,agency_eligible,affiliate_amount_kobo,agency_amount_kobo,status)
  VALUES(NEW.reference,NEW.store_id,NEW.owner_id,NEW.amount_kobo,paid,
    CASE WHEN ar_count=1 THEN ar_id ELSE NULL END,ag_id,ar_count,ag_eligible,
    round(NEW.amount_kobo*0.30)::integer,round(NEW.amount_kobo*0.20)::integer,
    CASE WHEN ar_count>0 OR ag_eligible THEN 'review' ELSE 'no_partner' END)
  ON CONFLICT(reference) DO NOTHING;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.storvo_capture_partner_payment() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER storvo_capture_partner_payment AFTER UPDATE OF status ON public.storvo_subscription_intents
FOR EACH ROW EXECUTE FUNCTION public.storvo_capture_partner_payment();

-- Only the provider-verification backend calls this; retain old entry point
-- for existing sandbox deployment. The trigger rejects un-timestamped live finalization.
CREATE FUNCTION public.storvo_finalize_subscription_v2(p_reference text,p_mode text,p_transaction_id text,p_amount integer,p_currency text,p_paid_at timestamptz)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r public.storvo_subscription_intents%ROWTYPE;
BEGIN
  SELECT * INTO r FROM public.storvo_subscription_intents WHERE reference=p_reference FOR UPDATE;
  IF NOT FOUND OR r.mode IS DISTINCT FROM p_mode OR p_paid_at IS NULL OR p_paid_at<r.created_at-interval '5 minutes' OR p_paid_at>now()+interval '5 minutes'
    THEN RAISE EXCEPTION 'Payment timestamp mismatch'; END IF;
  IF r.status='pending' THEN
    UPDATE public.storvo_subscription_intents SET provider_paid_at=p_paid_at WHERE reference=p_reference;
  END IF;
  RETURN public.storvo_finalize_subscription(p_reference,p_mode,p_transaction_id,p_amount,p_currency);
END $$;
REVOKE ALL ON FUNCTION public.storvo_finalize_subscription_v2(text,text,text,integer,text,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_finalize_subscription_v2(text,text,text,integer,text,timestamptz) TO service_role;

-- An operator must independently validate attribution, prior legacy payments,
-- and partner eligibility before approving a candidate. No browser RPC access.
CREATE FUNCTION public.storvo_review_partner_payment(p_reference text,p_decision text,p_note text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r public.storvo_partner_payment_review%ROWTYPE; partner_id uuid;
BEGIN
  IF p_decision NOT IN ('affiliate','agency','decline') OR coalesce(length(trim(p_note)),0)<10 THEN RAISE EXCEPTION 'Review decision and evidence required'; END IF;
  SELECT * INTO r FROM public.storvo_partner_payment_review WHERE reference=p_reference FOR UPDATE;
  IF NOT FOUND OR r.status<>'review' THEN RAISE EXCEPTION 'No open review'; END IF;
  IF p_decision='affiliate' THEN
    IF r.affiliate_eligible_count<>1 OR r.affiliate_referral_id IS NULL THEN RAISE EXCEPTION 'Affiliate attribution ambiguous'; END IF;
    SELECT a.id INTO partner_id FROM public.affiliate_referrals f JOIN public.affiliates a ON a.id=f.affiliate_id
    WHERE f.id=r.affiliate_referral_id AND f.referred_user_id=r.owner_id AND a.status='active'
      AND a.user_id IS DISTINCT FROM r.owner_id AND r.paid_at>=f.signup_date AND r.paid_at<f.signup_date+interval '1 year';
    IF partner_id IS NULL THEN RAISE EXCEPTION 'Affiliate no longer eligible'; END IF;
    INSERT INTO public.affiliate_commissions(affiliate_id,referral_id,seller_id,subscription_store_id,commission_amount,period_month,status,payment_reference)
    VALUES(partner_id,r.affiliate_referral_id,r.owner_id,r.store_id,r.affiliate_amount_kobo/100.0,date_trunc('month',r.paid_at AT TIME ZONE 'UTC')::date,'pending',r.reference);
    UPDATE public.affiliate_referrals SET converted_to_pro=true,converted_at=coalesce(converted_at,r.paid_at) WHERE id=r.affiliate_referral_id;
  ELSIF p_decision='agency' THEN
    PERFORM pg_advisory_xact_lock(hashtextextended(r.store_id::text||':agency-commission',0));
    IF NOT r.agency_eligible OR EXISTS(SELECT 1 FROM public.agency_commissions WHERE store_id=r.store_id AND status<>'cancelled') THEN RAISE EXCEPTION 'Agency first-payment rule not satisfied'; END IF;
    SELECT a.id INTO partner_id FROM public.agency_referrals f JOIN public.agencies a ON a.id=f.agency_id
    WHERE f.id=r.agency_referral_id AND f.store_id=r.store_id AND a.is_active AND a.user_id<>r.owner_id AND f.created_at<=r.paid_at;
    IF partner_id IS NULL THEN RAISE EXCEPTION 'Agency no longer eligible'; END IF;
    INSERT INTO public.agency_commissions(agency_id,store_id,amount,subscription_period,status,payment_reference)
    VALUES(partner_id,r.store_id,r.agency_amount_kobo/100.0,to_char(r.paid_at AT TIME ZONE 'UTC','YYYY-MM'),'pending',r.reference);
    UPDATE public.agencies SET total_earnings=total_earnings+r.agency_amount_kobo/100.0,updated_at=now() WHERE id=partner_id;
  END IF;
  UPDATE public.storvo_partner_payment_review SET status=CASE p_decision WHEN 'decline' THEN 'declined' ELSE 'approved_'||p_decision END,review_note=p_note,reviewed_at=now() WHERE reference=r.reference;
  RETURN p_decision;
END $$;
REVOKE ALL ON FUNCTION public.storvo_review_partner_payment(text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_review_partner_payment(text,text,text) TO service_role;

-- Legacy events must be reconciled against existing subscriptions before
-- applying any entitlement or reward. Only the verified backend may enqueue.
CREATE TABLE public.storvo_legacy_payment_review(
  reference text PRIMARY KEY CHECK(reference ~ '^pro_[0-9a-f-]{36}_[0-9]+$'),
  provider_transaction_id text NOT NULL UNIQUE,
  store_id uuid NOT NULL REFERENCES public.stores(id),
  amount_kobo integer NOT NULL CHECK(amount_kobo=350000),
  provider_paid_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.storvo_legacy_payment_review ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.storvo_legacy_payment_review FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,INSERT ON public.storvo_legacy_payment_review TO service_role;
COMMIT;
