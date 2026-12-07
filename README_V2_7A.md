# Storvo V2.7A isolated payment sandbox

This package adds a service-role-only test ledger, one authenticated test-only Edge Function, and a local development test screen. It does not change the real checkout, inventory, revenue, subscriptions, bank connection or live keys. The single test row per store is intentional to avoid duplicate initializations.

## Install

1. Copy this package into the project root. App.tsx is based on the V2.6B replacement; preserve other edits if any.
2. Run the new SQL migration once in Supabase SQL Editor.
3. Deploy only storvo-payment-test:

   npx supabase functions deploy storvo-payment-test --project-ref iwpduihkkzijilcdwhyf --use-api

   Keep the existing authentication settings. No additional secret is needed; existing test mode, test key and allowlisted store must remain configured. Do not modify the live or test Paystack webhook during this exercise.
4. Run npm run build and npm run dev. As Wigs by Layla's owner, open http://localhost:5000/dashboard/payment-test.
5. Refresh test status, create the test payment once, then open the Paystack checkout link. Confirm that Paystack indicates test mode. Use only the official test card from https://paystack.com/docs/payments/test-payments/ with a future expiry. Never use a real card.
6. Return to the sandbox screen and click Verify test payment. Refresh and verify again: the same row should remain verified.
7. In SQL Editor, inspect non-sensitive ledger fields:

   SELECT mode,status,amount_kobo,currency,provider_transaction_id IS NOT NULL AS has_transaction,verified_at
   FROM public.storvo_payment_test_ledger WHERE store_id='4e21f336-61e1-4baa-98ac-46800fb6956b';

   Expected: test, verified, 100000, NGN, true, timestamp.

The server independently compares transaction status, domain, reference, amount, currency, metadata and merchant subaccount identity from Paystack. If Paystack does not return the expected subaccount identity, stop and review rather than weaken the check. No raw provider payloads or card information are saved or logged.

The test function refuses all live keys and all stores except the configured sandbox store; it authenticates owner identity and verified email. Test initialization metadata is not subscription metadata. No successful test payment activates a subscription or creates a real order. The production webhook deployed version still needs separate review.

Local tests: node --experimental-strip-types --test tests/payment-test-verification.test.mjs

Keep the temporary create-subaccount-test invocation out of the production commit. Retire or permanently pin that existing test endpoint before switching merchant mode to live.
