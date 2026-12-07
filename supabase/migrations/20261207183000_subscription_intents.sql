BEGIN;
ALTER TABLE public.subscriptions ADD COLUMN IF NOT EXISTS billing_period text;
ALTER TABLE public.subscriptions ADD COLUMN IF NOT EXISTS billing_offer text;
CREATE TABLE public.storvo_subscription_intents(
  reference text PRIMARY KEY CHECK(reference ~ '^storvo-sub-(test|live)-[a-f0-9]{32}$'),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE RESTRICT,
  owner_id uuid NOT NULL,
  email text NOT NULL,
  mode text NOT NULL CHECK(mode IN ('test','live')),
  offer text NOT NULL CHECK(offer IN ('monthly','annual','launch_circle')),
  amount_kobo integer NOT NULL,
  currency text NOT NULL DEFAULT 'NGN' CHECK(currency='NGN'),
  status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','verified')),
  authorization_url text,
  provider_transaction_id text UNIQUE,
  verified_at timestamptz,
  applied_expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK(reference LIKE 'storvo-sub-'||mode||'-%'),
  CHECK((offer='monthly' AND amount_kobo=350000) OR (offer='annual' AND amount_kobo=3500000) OR (offer='launch_circle' AND amount_kobo=2450000)),
  CHECK(status<>'verified' OR (provider_transaction_id IS NOT NULL AND verified_at IS NOT NULL)),
  CHECK(mode<>'test' OR applied_expires_at IS NULL)
);
CREATE UNIQUE INDEX storvo_one_subscription_pending ON public.storvo_subscription_intents(store_id,mode) WHERE status='pending';
CREATE TABLE public.storvo_launch_circle_claims(
  owner_id uuid PRIMARY KEY,
  store_id uuid NOT NULL UNIQUE REFERENCES public.stores(id) ON DELETE RESTRICT,
  reference text NOT NULL UNIQUE REFERENCES public.storvo_subscription_intents(reference) ON DELETE RESTRICT,
  claimed_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.storvo_subscription_intents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.storvo_launch_circle_claims ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.storvo_subscription_intents,public.storvo_launch_circle_claims FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.storvo_subscription_intents,public.storvo_launch_circle_claims TO service_role;

CREATE FUNCTION public.storvo_prepare_subscription(p_store_id uuid,p_owner uuid,p_email text,p_mode text,p_offer text,p_reference text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  r public.storvo_subscription_intents%ROWTYPE;
  amount integer;
BEGIN
  IF p_mode NOT IN ('test','live') OR p_offer NOT IN ('monthly','annual','launch_circle') OR p_email IS NULL OR length(p_email)>255 THEN RAISE EXCEPTION 'Invalid subscription request'; END IF;
  IF p_mode='test' AND p_store_id IS DISTINCT FROM '4e21f336-61e1-4baa-98ac-46800fb6956b'::uuid THEN RAISE EXCEPTION 'Test store unavailable'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.stores WHERE id=p_store_id AND user_id=p_owner AND is_active) THEN RAISE EXCEPTION 'Store unavailable'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_store_id::text||':subscription:'||p_mode,0));
  SELECT * INTO r FROM public.storvo_subscription_intents WHERE store_id=p_store_id AND mode=p_mode AND status='pending';
  IF FOUND THEN RAISE EXCEPTION 'A subscription payment already exists; resume it'; END IF;
  amount:=CASE p_offer WHEN 'monthly' THEN 350000 WHEN 'annual' THEN 3500000 ELSE 2450000 END;
  IF p_offer='launch_circle' AND p_mode='live' THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('storvo_launch_circle_capacity',0));
    IF (SELECT count(*) FROM public.storvo_launch_circle_claims)>=100 OR EXISTS(SELECT 1 FROM public.storvo_launch_circle_claims WHERE owner_id=p_owner OR store_id=p_store_id) THEN RAISE EXCEPTION 'Launch Circle unavailable'; END IF;
  END IF;
  INSERT INTO public.storvo_subscription_intents(reference,store_id,owner_id,email,mode,offer,amount_kobo)
    VALUES(p_reference,p_store_id,p_owner,p_email,p_mode,p_offer,amount) RETURNING * INTO r;
  IF p_offer='launch_circle' AND p_mode='live' THEN
    INSERT INTO public.storvo_launch_circle_claims(owner_id,store_id,reference) VALUES(p_owner,p_store_id,p_reference);
  END IF;
  RETURN to_jsonb(r);
END;
$$;
REVOKE ALL ON FUNCTION public.storvo_prepare_subscription(uuid,uuid,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_prepare_subscription(uuid,uuid,text,text,text,text) TO service_role;

CREATE FUNCTION public.storvo_save_subscription_url(p_reference text,p_url text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF p_url IS NULL OR p_url !~ '^https://checkout\.paystack\.com/[A-Za-z0-9_-]+$' THEN RETURN false; END IF;
  UPDATE public.storvo_subscription_intents SET authorization_url=p_url WHERE reference=p_reference AND status='pending' AND authorization_url IS NULL;
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION public.storvo_save_subscription_url(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_save_subscription_url(text,text) TO service_role;

CREATE FUNCTION public.storvo_finalize_subscription(p_reference text,p_mode text,p_transaction_id text,p_amount integer,p_currency text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  r public.storvo_subscription_intents%ROWTYPE;
  expiry timestamptz;
  duration interval;
BEGIN
  SELECT * INTO r FROM public.storvo_subscription_intents WHERE reference=p_reference FOR UPDATE;
  IF NOT FOUND OR r.mode IS DISTINCT FROM p_mode OR r.amount_kobo IS DISTINCT FROM p_amount OR r.currency IS DISTINCT FROM p_currency
    OR p_transaction_id IS NULL OR p_transaction_id !~ '^[0-9]+$' OR (r.provider_transaction_id IS NOT NULL AND r.provider_transaction_id<>p_transaction_id)
    THEN RAISE EXCEPTION 'Subscription verification mismatch'; END IF;
  IF r.status='verified' THEN RETURN jsonb_build_object('status','verified','mode',r.mode,'expires_at',r.applied_expires_at); END IF;
  IF r.mode='live' THEN
    PERFORM pg_advisory_xact_lock(hashtextextended(r.store_id::text||':subscription:apply',0));
    IF NOT EXISTS(SELECT 1 FROM public.stores WHERE id=r.store_id AND user_id=r.owner_id) THEN RAISE EXCEPTION 'Ownership requires review'; END IF;
    IF r.offer='launch_circle' AND NOT EXISTS(SELECT 1 FROM public.storvo_launch_circle_claims WHERE reference=r.reference AND owner_id=r.owner_id) THEN RAISE EXCEPTION 'Offer allocation missing'; END IF;
    SELECT expires_at INTO expiry FROM public.subscriptions WHERE store_id=r.store_id AND plan='pro' AND is_active FOR UPDATE;
    duration:=CASE WHEN r.offer='monthly' THEN interval '1 month' ELSE interval '1 year' END;
    expiry:=greatest(coalesce(expiry,now()),now())+duration;
    INSERT INTO public.subscriptions(store_id,plan,is_active,started_at,expires_at,billing_period,billing_offer)
      VALUES(r.store_id,'pro',true,now(),expiry,CASE WHEN r.offer='monthly' THEN 'monthly' ELSE 'annual' END,r.offer)
      ON CONFLICT(store_id) DO UPDATE SET plan='pro',is_active=true,expires_at=excluded.expires_at,billing_period=excluded.billing_period,billing_offer=excluded.billing_offer,updated_at=now();
  END IF;
  UPDATE public.storvo_subscription_intents SET status='verified',provider_transaction_id=p_transaction_id,verified_at=now(),applied_expires_at=expiry WHERE reference=r.reference;
  RETURN jsonb_build_object('status','verified','mode',r.mode,'expires_at',expiry);
END;
$$;
REVOKE ALL ON FUNCTION public.storvo_finalize_subscription(text,text,text,integer,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_finalize_subscription(text,text,text,integer,text) TO service_role;
COMMIT;
