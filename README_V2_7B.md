# Storvo V2.7B — integrated cart sandbox

Owner-only local development test of physical product cart, variant price, stock availability, flat delivery or advanced delivery/pickup, Paystack test split and transaction verification. No actual order, customer, stock reservation, inventory change, subscription or revenue record is created. Stock values shown after verification are simulated from the initial snapshot, not live mutations. One test checkout per store is intentional.

## Install

Extract to the project. App.tsx is based on the V2.7A package and Checkout.tsx on V2.5 security checkout. Preserve any later edits to those files if applicable. Run the migration once in Supabase SQL Editor, then deploy ONLY:

```powershell
npx supabase functions deploy storvo-cart-payment-test --project-ref iwpduihkkzijilcdwhyf --use-api
```

Keep existing test key, mode and test store secret unchanged. No webhook changes. Build and start local development.

## Test

1. Sign in as Wigs by Layla owner in normal browser. Open http://localhost:5000/store/wigs-by-layla.
2. Choose an active in-stock physical product (choose variant if applicable). Go to checkout, select delivery/pickup when advanced fulfilment is enabled.
3. Use the new Test Paystack button in the owner-only sandbox box. Do NOT click Place Order. No real customer personal data is needed by the sandbox. The server uses the signed-in owner's verified email for Paystack.
4. On /dashboard/cart-payment-test click Refresh test status. Confirm the subtotal, delivery fee, variant and total match the cart and click the Paystack test checkout link. Use only official test card details, not a real card. On return, refresh status then verify.
5. Confirm the verified status, simulated inventory display, and that real order count, revenue and stock did not change. Refresh again to confirm the same verified row.

```sql
SELECT mode,status,subtotal,fee,amount_kobo,currency,provider_transaction_id IS NOT NULL AS has_transaction,verified_at
FROM public.storvo_cart_payment_test WHERE store_id='4e21f336-61e1-4baa-98ac-46800fb6956b';
```

If payment status is initializing/review or an error occurs, do not create another payment. Open the status screen and inspect the result. The ledger stores only an isolated snapshot, no customer address, phone or card data. This update does not enable live merchant checkout. Real inventory reservation, atomic order finalization, cancellation/refund handling, verified webhook processing and merchant live activation must be implemented and tested separately.

Local verification tests: node --experimental-strip-types --test tests/cart-payment-verification.test.mjs
