export type SandboxPayment = {
  reference: string;
  amount_kobo: number;
  email: string;
  product_id: string;
  store_id: string;
};

type Transaction = {
  domain?: string;
  status?: string;
  reference?: string;
  amount?: number;
  currency?: string;
  id?: number | string;
  customer?: { email?: string };
  metadata?: unknown;
};

export function verifySandboxPayment(payment: SandboxPayment, transaction: Transaction | null) {
  if (!transaction || transaction.domain !== "test" || transaction.status !== "success" ||
      transaction.reference !== payment.reference || transaction.amount !== payment.amount_kobo ||
      transaction.currency !== "NGN" || !/^[1-9]\d*$/.test(String(transaction.id ?? "")) ||
      typeof transaction.customer?.email !== "string" ||
      transaction.customer.email.toLowerCase() !== payment.email.toLowerCase()) {
    return false;
  }

  let metadata = transaction.metadata;
  if (typeof metadata === "string") {
    try {
      metadata = JSON.parse(metadata);
    } catch {
      return false;
    }
  }
  if (!metadata || typeof metadata !== "object") return false;
  const details = metadata as Record<string, unknown>;
  return details.type === "storvo_digital_buyer_test" &&
    details.product_id === payment.product_id &&
    details.store_id === payment.store_id &&
    details.reference === payment.reference;
}
