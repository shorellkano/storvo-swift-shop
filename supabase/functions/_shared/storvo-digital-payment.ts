import { provider, verifyLiveTransaction } from "./storvo-live-payment.ts";

export function digitalReference(value: unknown): value is string {
  return typeof value === "string" && /^storvo-digital-live-[a-f0-9]{32}$/.test(value);
}

export function verifyDigitalTransaction(data: any, intent: any) {
  let metadata = data?.metadata;
  if (typeof metadata === "string") {
    try { metadata = JSON.parse(metadata); } catch { return false; }
  }
  return metadata?.type === "storvo_digital_live" &&
    metadata.product_id === intent.product_id &&
    typeof data.paid_at === "string" && Number.isFinite(Date.parse(data.paid_at)) &&
    verifyLiveTransaction({ ...data, metadata: { ...metadata, type: "storvo_live_cart" } }, intent);
}

export async function finalizeDigitalPayment(admin: any, key: string, intent: any) {
  const payment = await provider(key, "/transaction/verify/" + encodeURIComponent(intent.reference));
  if (payment?.status !== "success") return null;
  if (!verifyDigitalTransaction(payment, intent)) throw new Error("Digital payment mismatch");
  const { data: orderNumber, error } = await admin.rpc("storvo_finalize_digital_payment", {
    p_reference: intent.reference, p_provider_id: String(payment.id), p_paid_at: payment.paid_at,
  });
  if (error || !orderNumber) throw new Error("Digital order unavailable");
  return orderNumber as string;
}
