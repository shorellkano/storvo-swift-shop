# Storvo V2.7D — staged live checkout infrastructure

This is a disabled staging implementation for physical products only. It adds service-only pricing and intent creation, independent Paystack verification, an idempotent finalizer, guest return/status screen, and a separate signed webhook handler. The store gate remains empty, the environment flag and separate live key are not set. No live transaction is enabled.

## Install and verify disabled state
1. Extract into repository root. App.tsx and Checkout.tsx are based on V2.7B. Preserve any later changes.
2. Apply the SQL migration once. Do not insert into the live gate or set the environment flag.
3. Run npm run build and npm run dev. Confirm normal manual checkout and existing sandbox remain available. The live payment button must not appear for current stores.
4. Read-only SQL:

```sql
SELECT count(*) AS enabled_stores FROM public.storvo_live_checkout_gate WHERE enabled;
SELECT count(*) AS live_intents FROM public.storvo_live_payment_intents;
```

Expected both zero.

## Do not deploy the new functions or change webhook URLs yet

The existing subscription webhook must remain in service. Paystack's live webhook must be routed to a unified handler that preserves subscription handling and dispatches cart events to the new verified finalizer. The staged storvo-live-webhook demonstrates the cart handler only; it must not replace the subscription webhook. The new handler supports legacy signed raw body or timestamped signing secret format. There is no automatic live activation.

Before commercial activation: review gateway authentication configuration, a separately configured live Paystack key, signing secret, secure subaccount and settlement onboarding, finalizer and reconciliation/refund tests, guest abuse controls, retry/resume behavior, and actual fee split. Retire or permanently pin create-subaccount-test before switching any merchant-connect mode. No existing test secrets should be changed. A verified payment with inadequate stock moves to paid_review rather than producing a false paid order. This is not pre-payment stock reservation; a reconciliation workflow is required. The live code is not yet validated against the actual Paystack live environment or database. Digital products and services are excluded from this physical checkout gate.

Local unit tests: node --experimental-strip-types --test tests/live-payment-verification.test.mjs.
