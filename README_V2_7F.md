# Storvo V2.7F – staged partner commission and payment review

Approved default amounts are 30% affiliate and 20% agency of actual verified subscription revenue. The new path uses these fixed approved rates (not client-editable rate fields). Affiliate eligibility uses the provider payment time and the first year after signup. Agency rewards are limited to the first verified subscription payment; legacy payment history must be independently checked. Only one programme can be approved for each payment. Existing partner attribution is not yet sufficiently trusted to authorize automatic credits, so candidate commissions are recorded for operator review, not automatically paid or credited. No payout is initiated. All test transactions are excluded.

The old agency trigger is preserved for legacy subscriptions only. The old monthly uniqueness rule remains for legacy affiliate rows, while new rows have a unique payment reference. The new subscription verifier stores the provider payment timestamp and uses a service-only transaction wrapper; the existing sandbox path stays unchanged. After verified live subscription processing a review entry is produced atomically. The approval routine is service-only, requires evidence, validates eligibility again and creates one existing dashboard commission record in that same transaction. Historical or ambiguous attribution must not be guessed. Never approve both programmes.

The unified webhook is still staged. It independently verifies recognized legacy successful payments before durably queuing them for reconciliation; it never extends existing Pro access on legacy references. The old webhook is not replaced. Reconcile outstanding and previously processed legacy payments against actual payment records before moving the provider webhook URL or retiring the old initializer. The existing legacy commission behaviour remains unchanged until cutover.

The test bank function is now permanently test-only and restricted to the existing Wigs by Layla test store. The staged live bank function requires a separate live key and explicit live flag. Do not change current environment values.

## Installation
1. Extract archive into repo root. Apply migration 20261207230000_partner_payment_review.sql once. It aborts if live cart/subscription ledgers are not empty or a live cart gate is enabled.
2. Deploy ONLY create-subaccount-test using the existing deployment configuration. No change to production webhook, legacy initializer, merchant bank onboarding or subscription checkout function yet.
3. npm run build and verify read-only baseline:

```sql
SELECT
  (SELECT count(*) FROM public.subscriptions WHERE plan='pro' AND is_active) AS active_pro,
  (SELECT count(*) FROM public.storvo_partner_payment_review) AS partner_review,
  (SELECT count(*) FROM public.storvo_legacy_payment_review) AS legacy_review,
  (SELECT count(*) FROM public.affiliate_commissions) AS affiliate_commissions,
  (SELECT count(*) FROM public.storvo_launch_circle_claims) AS live_claims,
  (SELECT count(*) FROM public.storvo_live_checkout_gate WHERE enabled) AS enabled_stores;
```
Expected active_pro=7 (unless legitimate existing activity changes this), remaining counts 0. Existing verified sandbox should remain available and no new review record should be created.

## Before live activation
Do not deploy the staged unified webhook or live checkout, push frontend to production, change keys, or enable merchant gates. Remaining checks: verified referral attribution and partner financial field permissions; legacy payment history and webhook cutover; safe expiry/reconciliation of pending payments and Launch Circle allocations; chargebacks/refunds and commission reversals; production merchant settlement and exact fee split; digital/service flows. The migration and service functions have not been executed against an integration database; local unit tests check only payment matching and timestamp validation.

Unit tests: node --experimental-strip-types --test tests/partner-payment-verification.test.mjs
