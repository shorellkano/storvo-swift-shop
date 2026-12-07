BEGIN;
CREATE TABLE public.storvo_payment_test_ledger (
  store_id uuid PRIMARY KEY REFERENCES public.stores(id) ON DELETE CASCADE,
  created_by uuid NOT NULL,
  reference text NOT NULL UNIQUE CHECK (reference ~ '^storvo-test-[a-f0-9]{32}$'),
  mode text NOT NULL DEFAULT 'test' CHECK (mode='test'),
  amount_kobo integer NOT NULL DEFAULT 100000 CHECK (amount_kobo=100000),
  currency text NOT NULL DEFAULT 'NGN' CHECK (currency='NGN'),
  subaccount_code text NOT NULL CHECK (subaccount_code ~ '^ACCT_[A-Za-z0-9]+$'),
  provider_subaccount_id text NOT NULL CHECK (provider_subaccount_id ~ '^[0-9]+$'),
  status text NOT NULL DEFAULT 'initializing' CHECK (status IN ('initializing','pending','verified','review')),
  authorization_url text,
  provider_transaction_id text UNIQUE,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (status <> 'verified' OR (provider_transaction_id IS NOT NULL AND verified_at IS NOT NULL))
);
ALTER TABLE public.storvo_payment_test_ledger ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.storvo_payment_test_ledger FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.storvo_payment_test_ledger TO service_role;
COMMIT;
