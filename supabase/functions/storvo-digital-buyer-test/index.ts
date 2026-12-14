import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { verifySandboxPayment } from "./verify.ts";

const origin = "http://localhost:5000";
const productId = "4049bb41-31af-40bc-8817-dbb327b371e3";
const headers = {
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers": "authorization,apikey,content-type,x-client-info,x-supabase-client-platform,x-supabase-client-platform-version,x-supabase-client-runtime,x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "POST,OPTIONS",
  "Cache-Control": "no-store",
  "Content-Type": "application/json",
};

function reply(body: object, status = 200) {
  return new Response(JSON.stringify(body), { status, headers });
}

async function digest(value: string) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
}

async function paystack(key: string, path: string, body?: object) {
  const response = await fetch("https://api.paystack.co" + path, {
    method: body ? "POST" : "GET",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const result = await response.json();
  return response.ok && result.status === true ? result.data : null;
}

Deno.serve(async (request) => {
  if (request.headers.get("origin") !== origin) return reply({ error: "Use localhost for this test." }, 403);
  if (request.method === "OPTIONS") return new Response(null, { headers });
  if (request.method !== "POST") return reply({ error: "Method not allowed." }, 405);

  try {
    const key = Deno.env.get("PAYSTACK_TEST_SECRET_KEY");
    const storeId = Deno.env.get("STORVO_DIGITAL_SANDBOX_STORE_ID");
    const inviteHash = Deno.env.get("STORVO_DIGITAL_BUYER_TEST_CODE_HASH");
    if (!key?.startsWith("sk_test_") || !storeId || !inviteHash) {
      return reply({ error: "Buyer sandbox is not configured." }, 503);
    }

    const { action, email, code, reference, buyer_token: token } = await request.json();
    if (!["initialize", "verify"].includes(action) || typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
      return reply({ error: "Invalid test request." }, 400);
    }
    const tokenHash = await digest(token);
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    if (action === "verify") {
      if (typeof reference !== "string" || !/^storvo-buyer-test-[a-f0-9]{32}$/.test(reference)) {
        return reply({ error: "Invalid test reference." }, 400);
      }

      const { data: payment, error } = await admin.from("storvo_digital_buyer_test").select("*")
        .eq("reference", reference).eq("buyer_token_hash", tokenHash)
        .eq("store_id", storeId).eq("product_id", productId)
        .gte("created_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
        .maybeSingle();
      if (error || !payment) return reply({ error: "Test purchase unavailable in this session." }, 404);

      const transaction = await paystack(key, "/transaction/verify/" + reference);
      if (!verifySandboxPayment(payment, transaction)) return reply({ status: "unverified" });
      const { data, error: signingError } = await admin.storage.from("storvo-private-downloads")
        .createSignedUrl(payment.object_path, 120, { download: payment.filename });
      if (signingError || !data?.signedUrl) return reply({ error: "Payment verified. Try again to get the file." }, 503);
      return reply({ status: "verified", download_url: data.signedUrl });
    }

    if (typeof code !== "string" || !/^[a-f0-9]{64}$/.test(code) || await digest(code) !== inviteHash) {
      return reply({ error: "Invalid buyer test code." }, 403);
    }
    if (typeof email !== "string" || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return reply({ error: "Enter a valid email." }, 400);
    }

    const { data: product, error: productError } = await admin.from("products").select("price")
      .eq("id", productId).eq("store_id", storeId).eq("is_active", false)
      .eq("product_type", "digital").maybeSingle();
    const { data: asset, error: assetError } = await admin.from("storvo_digital_assets").select("object_path,filename")
      .eq("product_id", productId).eq("store_id", storeId).maybeSingle();
    const amount = Math.round(Number(product?.price) * 100);
    if (productError || assetError || !product || !asset || !Number.isSafeInteger(amount) || amount < 1 || amount > 2147483647) {
      return reply({ error: "The wedding kit must be a priced draft with an attached file." }, 409);
    }

    const testReference = "storvo-buyer-test-" + crypto.randomUUID().replaceAll("-", "");
    const metadata = { type: "storvo_digital_buyer_test", store_id: storeId, product_id: productId, reference: testReference };
    const { error } = await admin.from("storvo_digital_buyer_test").insert({
      reference: testReference, buyer_token_hash: tokenHash, product_id: productId, store_id: storeId,
      email, amount_kobo: amount, object_path: asset.object_path, filename: asset.filename,
    });
    if (error) return reply({ error: "Could not record the test purchase." }, 503);

    const checkout = await paystack(key, "/transaction/initialize", {
      email, amount, currency: "NGN", reference: testReference,
      callback_url: origin + "/store/upbeatz-marcom-digital?buyer-test=1",
      metadata: JSON.stringify(metadata),
    });
    if (checkout?.reference !== testReference ||
        typeof checkout.authorization_url !== "string" ||
        !/^https:\/\/checkout\.paystack\.com\/[A-Za-z0-9_-]+$/.test(checkout.authorization_url)) {
      return reply({ error: "Unable to open Paystack test checkout." }, 502);
    }
    return reply({ reference: testReference, checkout_url: checkout.authorization_url });
  } catch {
    return reply({ error: "Buyer sandbox temporarily unavailable." }, 503);
  }
});
