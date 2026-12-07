import test from "node:test";
import assert from "node:assert/strict";
import { checkSubscriptionPayment, subscriptionReference } from "../supabase/functions/_shared/storvo-subscription-payment.ts";
const reference = "storvo-sub-test-" + "a".repeat(32);
const row = { reference, mode: "test", offer: "launch_circle", amount_kobo: 2450000, store_id: "fixture-store", email: "owner@example.invalid" };
const payment = { reference, domain: "test", status: "success", amount: 2450000, currency: "NGN", id: 123, customer: { email: row.email }, metadata: { type: "storvo_subscription_v2", offer: row.offer, store_id: row.store_id, reference }, subaccount: {}, split: {} };
test("correct sandbox payment matches", () => assert.equal(checkSubscriptionPayment(payment, row), true));
test("payment references distinguish mode and product", () => {
  assert.equal(subscriptionReference(reference), true);
  assert.equal(subscriptionReference("storvo-live-" + "a".repeat(32)), false);
});
for (const [field, value] of Object.entries({ domain: "live", amount: 350000, currency: "USD", status: "failed", reference: "wrong", id: null, customer: { email: "other@example.invalid" }, metadata: { ...payment.metadata, offer: "monthly" }, subaccount: { id: 9 }, split: { id: 9 } })) {
  test("reject mismatched " + field, () => assert.equal(checkSubscriptionPayment({ ...payment, [field]: value }, row), false));
}
