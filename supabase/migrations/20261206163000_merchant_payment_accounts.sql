BEGIN;
SET LOCAL lock_timeout='5s';

-- Verified payout mapping is independent of public storefront data.
CREATE TABLE IF NOT EXISTS public.storvo_merchant_payment_accounts (
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  mode text NOT NULL CHECK (mode IN ('test','live')),
  subaccount_code text CHECK (subaccount_code ~ '^ACCT_[A-Za-z0-9]+$'),
  status text NOT NULL DEFAULT 'connecting' CHECK (status IN ('connecting','connected')),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(store_id,mode),
  UNIQUE(mode,subaccount_code),
  CHECK ((status='connecting' AND subaccount_code IS NULL) OR (status='connected' AND subaccount_code IS NOT NULL))
);
ALTER TABLE public.storvo_merchant_payment_accounts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.storvo_merchant_payment_accounts FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.storvo_merchant_payment_accounts TO service_role;

-- A seller can edit their business profile, but cannot substitute payout
-- identifiers or payout verification fields in a browser request.
CREATE OR REPLACE FUNCTION public.storvo_guard_payout_fields()
RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
  IF current_user NOT IN ('anon','authenticated') THEN RETURN NEW; END IF;
  IF TG_OP='INSERT' THEN
    IF NEW.paystack_subaccount_code IS NOT NULL OR NEW.payout_bank_name IS NOT NULL OR NEW.payout_bank_code IS NOT NULL OR NEW.payout_account_number IS NOT NULL OR NEW.payout_account_name IS NOT NULL OR coalesce(NEW.payout_status,'pending')<>'pending' THEN RAISE EXCEPTION 'Payout configuration must use the payment service'; END IF;
  ELSE
    IF ROW(NEW.paystack_subaccount_code,NEW.payout_bank_name,NEW.payout_bank_code,NEW.payout_account_number,NEW.payout_account_name,NEW.payout_status) IS DISTINCT FROM ROW(OLD.paystack_subaccount_code,OLD.payout_bank_name,OLD.payout_bank_code,OLD.payout_account_number,OLD.payout_account_name,OLD.payout_status) THEN RAISE EXCEPTION 'Payout configuration must use the payment service'; END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.storvo_guard_payout_fields() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS storvo_guard_payout_fields ON public.stores;
CREATE TRIGGER storvo_guard_payout_fields BEFORE INSERT OR UPDATE ON public.stores FOR EACH ROW EXECUTE FUNCTION public.storvo_guard_payout_fields();
COMMIT;
