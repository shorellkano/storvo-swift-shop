# V2.7G – Partner financial write protection

The first migration restricts browser writes to financial data, payout requests, agency approval and referral attribution. It preserves existing partner profiles and records. Direct payout requests are deliberately paused until reconciliation and reversal workflows are ready. New affiliate referral timestamps and trial flags are server-controlled, and partner attribution is still reviewed under V2.7F. The old browser pro trial attempt was not authorized by the subscription RLS policy; the new local frontend records the referral without falsely promising an enabled trial. A secure, explicit trial implementation is still required if the offer is retained.

The frontend replacements use field-limited public lookup RPCs and correct old partner marketing copy to the approved 30% / 20% structure. They also show the payout pause. These replacements are local/staged only; do not deploy to Vercel yet. Existing public read policies still require the separate privacy cutover. The file staging/partner_private_reads_after_frontend_cutover.sql must not be run until compatible frontend deployment, referral links and owner dashboard flows have been verified. Do not copy it into migrations yet.

## Installation
1. Extract into repository root.
2. Apply only supabase/migrations/20261207233000_partner_financial_write_guards.sql.
3. npm run build. No function deployment or environment changes in this stage.
4. Verify read-only baseline:

```sql
SELECT
  (SELECT count(*) FROM public.subscriptions WHERE plan='pro' AND is_active) AS active_pro,
  (SELECT count(*) FROM public.affiliate_commissions) AS affiliate_commissions,
  (SELECT count(*) FROM public.agency_commissions) AS agency_commissions,
  (SELECT count(*) FROM public.storvo_launch_circle_claims) AS live_claims,
  (SELECT count(*) FROM public.storvo_live_checkout_gate WHERE enabled) AS enabled_stores;
```

Expected 7, 0, 0, 0, 0 unless legitimate legacy activity changes the baseline. No live enablement and no new test payment required.

## Next cutover prerequisites
Legacy subscription reconciliation, partner private read cutover, verified payout/reversal process, provider settlement verification, and staged frontend deployment. Keep the old Paystack webhook untouched until an explicit cutover is approved.

The SQL has not been executed against a local PostgreSQL instance; application and schema smoke checks must be completed by the project owner.
