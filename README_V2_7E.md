# V2.7E – Launch Circle subscription sandbox

Three prepaid Pro choices: NGN 3,500 for a month; NGN 35,000 for a year; NGN 24,500 first year Launch Circle (100 live places, one per owner/store). No automatic renewal. The cap is allocated under a database lock. Pending live allocations count until reconciled; never manually release a slot without checking the gateway for late payment.

## Local install
Extract the archive into the repository root. Apply 20261207183000_subscription_intents.sql once in SQL Editor. Deploy ONLY storvo-subscription-checkout:

```powershell
npx supabase functions deploy storvo-subscription-checkout --project-ref iwpduihkkzijilcdwhyf --use-api
npm run build
npm run dev
```

Keep all live keys and flags unchanged. In localhost Wigs by Layla settings, open Test subscription options. Select Launch Circle, continue, open Paystack test checkout in a new tab, complete using its test options, return to the original modal and click Verify payment. One sandbox payment is allowed for this store. No actual Pro expiry or live allocation changes. Use no real card.

```sql
SELECT mode,status,offer,amount_kobo,applied_expires_at
FROM public.storvo_subscription_intents;
SELECT count(*) AS live_claims FROM public.storvo_launch_circle_claims;
```

Expected: test / verified / launch_circle / 2450000 / NULL, live_claims = 0. Check existing Pro expiry is unchanged.

## Do not deploy to Vercel or activate live billing yet
The new modal intentionally blocks live checkout without server configuration. Leave existing production UI and old webhook running. The staged unified webhook dispatches new cart and subscription events with independent verification, but legacy subscription references and affiliate commission policy need reconciliation before switching. Annual and discounted affiliate commissions are not yet implemented. Do not deploy/repoint the unified webhook, change live secrets, or enable a store gate. Verify merchant settlement, reconciliation and failure handling before activation. Digital/service transaction delivery remains separate.

Unit test: node --experimental-strip-types --test tests/subscription-verification.test.mjs
