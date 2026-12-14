import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { provider, verifySignature } from "../_shared/storvo-live-payment.ts";
import { checkSubscriptionPayment } from "../_shared/storvo-subscription-payment.ts";

const storeId = "4e21f336-61e1-4baa-98ac-46800fb6956b";

async function verifyTestSignature(request: Request, body: Uint8Array<ArrayBuffer>, apiKey: string) {
  const modern = request.headers.get("paystack-signature");
  const secret = Deno.env.get("PAYSTACK_TEST_WEBHOOK_SIGNING_SECRET");
  if (modern || secret) return verifySignature(body, modern, null, secret, apiKey);

  const legacy = request.headers.get("x-paystack-signature");
  if (!legacy || !/^[a-f0-9]{128}$/.test(legacy)) return false;
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(apiKey), { name: "HMAC", hash: "SHA-512" }, false, ["verify"],
  );
  const signature = Uint8Array.from(legacy.match(/../g)!, (byte) => parseInt(byte, 16));
  return crypto.subtle.verify("HMAC", key, signature, body);
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const apiKey = Deno.env.get("PAYSTACK_TEST_SECRET_KEY");
  if (!apiKey?.startsWith("sk_test_") || Deno.env.get("STORVO_PAYMENT_TEST_STORE_ID") !== storeId) {
    return new Response("Test webhook not configured", { status: 503 });
  }

  try {
    const body = new Uint8Array(await request.arrayBuffer());
    if (body.length > 256000) return new Response("Too large", { status: 413 });
    if (!await verifyTestSignature(request, body, apiKey)) {
      return new Response("Invalid signature", { status: 401 });
    }
    const event = JSON.parse(new TextDecoder().decode(body));
    const reference = event.data?.reference;
    if (event.event !== "charge.success" || typeof reference !== "string" ||
      !/^storvo-sub-test-[a-f0-9]{32}$/.test(reference)) return new Response("Ignored");

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: payment, error } = await admin.from("storvo_subscription_intents")
      .select("mode,reference,store_id,offer,amount_kobo,email,status,provider_transaction_id,applied_expires_at")
      .eq("reference", reference).eq("mode", "test").eq("store_id", storeId).maybeSingle();
    if (error) return new Response("Sandbox record unavailable", { status: 503 });
    if (!payment) return new Response("Ignored");
    if (payment.status !== "verified" || payment.applied_expires_at !== null) {
      return new Response("Sandbox record requires review", { status: 409 });
    }

    const verified = await provider(apiKey, "/transaction/verify/" + encodeURIComponent(reference));
    if (!verified) return new Response("Paystack verification unavailable", { status: 503 });
    if (!checkSubscriptionPayment(verified, payment) ||
      String(verified.id) !== payment.provider_transaction_id ||
      String(event.data.id) !== payment.provider_transaction_id) {
      return new Response("Sandbox payment mismatch", { status: 409 });
    }
    return new Response("Verified sandbox delivery");
  } catch {
    return new Response("Sandbox delivery unavailable", { status: 503 });
  }
});
