import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { checkoutUrl, liveApiKey, provider } from "../_shared/storvo-live-payment.ts";
import { digitalReference, finalizeDigitalPayment } from "../_shared/storvo-digital-payment.ts";

const origin = "https://app.storvo.co";
const headers = {
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers": "authorization,apikey,content-type,x-client-info,x-supabase-client-platform,x-supabase-client-platform-version,x-supabase-client-runtime,x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "POST,OPTIONS",
  "Cache-Control": "no-store",
  "Content-Type": "application/json",
};
const table = "storvo_digital_payment_intents";
const uuid = (value: unknown) => typeof value === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
const reply = (body: object, status = 200) => new Response(JSON.stringify(body), { status, headers });

Deno.serve(async (request) => {
  if (request.headers.get("origin") !== origin) return reply({ error: "Checkout unavailable from this site." }, 403);
  if (request.method === "OPTIONS") return new Response(null, { headers });
  if (request.method !== "POST") return reply({ error: "Method not allowed." }, 405);

  try {
    const body = await request.text();
    if (body.length > 4096) return reply({ error: "Invalid checkout request." }, 400);
    const input = JSON.parse(body);
    const key = liveApiKey();
    if (!key) return reply({ error: "Payment service unavailable." }, 503);
    if (typeof input.token !== "string" || !/^[a-f0-9]{64}$/.test(input.token)) {
      return reply({ error: "Missing checkout session." }, 400);
    }
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input.token));
    const tokenHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    if (input.action === "verify") {
      if (!digitalReference(input.reference)) return reply({ error: "Invalid payment reference." }, 400);
      const { data: intent, error } = await admin.from(table).select("*")
        .eq("reference", input.reference).eq("token_hash", tokenHash).maybeSingle();
      if (error || !intent) return reply({ error: "No payment found in this checkout session." }, 404);
      const orderNumber = await finalizeDigitalPayment(admin, key, intent);
      if (!orderNumber) return reply({ status: "unverified" });
      const { data, error: downloadError } = await admin.storage.from("storvo-private-downloads")
        .createSignedUrl(intent.object_path, 120, { download: intent.filename });
      if (downloadError || !data?.signedUrl) return reply({ error: "Order paid. Try again to retrieve the file.", order_number: orderNumber }, 503);
      return reply({ status: "verified", order_number: orderNumber, download_url: data.signedUrl });
    }

    if (input.action !== "initialize" || Deno.env.get("STORVO_LIVE_DIGITAL_ENABLED") !== "true" ||
        !uuid(input.store_id) || input.store_id !== Deno.env.get("STORVO_LIVE_DIGITAL_STORE_ID") ||
        !uuid(input.product_id)) {
      return reply({ error: "Online checkout is unavailable for this product." }, 503);
    }
    const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
    const name = typeof input.name === "string" ? input.name.trim() : "";
    const phone = typeof input.phone === "string" ? input.phone.trim() : "";
    if (!name || name.length > 100 || phone.length > 20 || !/^[\d+() -]{7,20}$/.test(phone) ||
        !/^\d{7,15}$/.test(phone.replace(/\D/g, "")) || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return reply({ error: "Enter your name, phone number, and a valid email." }, 400);
    }

    const { data: account, error: accountError } = await admin.from("storvo_merchant_payment_accounts")
      .select("subaccount_code").eq("store_id", input.store_id).eq("mode", "live").eq("status", "connected").maybeSingle();
    if (accountError || !/^ACCT_[A-Za-z0-9]+$/.test(account?.subaccount_code ?? "")) {
      return reply({ error: "Merchant account unavailable." }, 503);
    }
    const sub = await provider(key, "/subaccount/" + encodeURIComponent(account!.subaccount_code));
    if (sub?.domain !== "live" || sub.active !== true || sub.is_verified !== true ||
        sub.currency !== "NGN" || sub.subaccount_code !== account!.subaccount_code || !/^\d+$/.test(String(sub.id))) {
      return reply({ error: "Merchant settlement unavailable." }, 503);
    }
    const { data: store, error: storeError } = await admin.from("stores").select("slug")
      .eq("id", input.store_id).eq("is_active", true).maybeSingle();
    if (storeError || !store || !/^[a-z0-9-]+$/.test(store.slug)) return reply({ error: "Store unavailable." }, 404);

    const reference = "storvo-digital-live-" + crypto.randomUUID().replaceAll("-", "");
    const { data: intent, error } = await admin.rpc("storvo_prepare_digital_payment", {
      p_store: input.store_id, p_product: input.product_id, p_reference: reference, p_token_hash: tokenHash,
      p_customer: { name, phone, email }, p_subaccount: sub.subaccount_code, p_provider_subaccount_id: String(sub.id),
    });
    if (error || !intent) return reply({ error: "Checkout unavailable. Check your listing and payment setup." }, 409);
    if (intent.reference !== reference) {
      if (checkoutUrl(intent.authorization_url) && !intent.order_id) {
        return reply({ reference: intent.reference, checkout_url: intent.authorization_url });
      }
      return reply({ error: "Checkout already exists. Check your payment status before retrying.", reference: intent.reference }, 409);
    }
    const checkout = await provider(key, "/transaction/initialize", {
      email, amount: intent.amount_kobo, currency: "NGN", reference, subaccount: intent.subaccount_code,
      transaction_charge: intent.platform_fee_kobo, bearer: "subaccount",
      callback_url: origin + "/store/" + store.slug + "?digital-checkout=" + intent.product_id,
      metadata: JSON.stringify({ type: "storvo_digital_live", store_id: intent.store_id, product_id: intent.product_id, reference }),
    });
    if (checkout?.reference !== reference || !checkoutUrl(checkout.authorization_url)) {
      return reply({ error: "Unable to open Paystack. Contact the seller before retrying.", reference }, 502);
    }
    const { error: writeError } = await admin.from(table).update({ authorization_url: checkout.authorization_url }).eq("reference", reference);
    if (writeError) return reply({ error: "Unable to save checkout. Contact the seller before retrying.", reference }, 503);
    return reply({ reference, checkout_url: checkout.authorization_url });
  } catch {
    return reply({ error: "Payment service unavailable. If you paid, retry verification from the same tab." }, 503);
  }
});
