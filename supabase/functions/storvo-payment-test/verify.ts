export type Expected = { reference: string; store_id: string; subaccount_code: string; provider_subaccount_id: string; amount_kobo: number; currency: string };
export function checkPayment(data: any, expected: Expected): boolean {
  if (!data || data.status !== "success" || data.domain !== "test" ||
      data.reference !== expected.reference || data.amount !== expected.amount_kobo ||
      data.currency !== expected.currency || !/^[0-9]+$/.test(String(data.id ?? ""))) return false;
  let metadata = data.metadata;
  if (typeof metadata === "string") { try { metadata = JSON.parse(metadata); } catch { return false; } }
  if (metadata?.type !== "storvo_isolated_test" || metadata?.store_id !== expected.store_id || metadata?.reference !== expected.reference) return false;
  const sub = data.subaccount;
  if (!sub || typeof sub !== "object") return false;
  const code = sub.subaccount_code;
  const id = sub.id;
  if (code != null && code !== expected.subaccount_code) return false;
  if (id != null && String(id) !== expected.provider_subaccount_id) return false;
  return code === expected.subaccount_code || (id != null && String(id) === expected.provider_subaccount_id);
}
export function safeCheckoutUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try { const u = new URL(value); return u.protocol === "https:" && u.hostname === "checkout.paystack.com" && !u.port && !u.username && !u.password && u.pathname !== "/"; }
  catch { return false; }
}
