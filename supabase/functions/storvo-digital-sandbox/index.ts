import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { verifySandboxPayment } from "./verify.ts";

const localhost = "http://localhost:5000";
const headers = {
  "Access-Control-Allow-Origin": localhost,
  "Access-Control-Allow-Headers": "authorization,apikey,content-type,x-client-info,x-supabase-client-platform,x-supabase-client-platform-version,x-supabase-client-runtime,x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "POST,OPTIONS",
  "Cache-Control": "no-store",
  "Content-Type": "application/json",
};
const reply = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers });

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
  if (request.headers.get("origin") !== localhost) return reply({ error: "Use the local dashboard." }, 403);
  if (request.method === "OPTIONS") return new Response(null, { headers });
  if (request.method !== "POST") return reply({ error: "Method not allowed." }, 405);
  try {
    const key = Deno.env.get("PAYSTACK_TEST_SECRET_KEY");
    const sandboxStore = Deno.env.get("STORVO_DIGITAL_SANDBOX_STORE_ID");
    if (!key?.startsWith("sk_test_") || !sandboxStore) return reply({ error: "Sandbox is not configured." }, 503);

    const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
    if (!token) return reply({ error: "Sign in as the store owner." }, 401);
    const url = Deno.env.get("SUPABASE_URL")!;
    const client = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!);
    const { data: { user }, error: authError } = await client.auth.getUser(token);
    if (authError || !user?.email || !user.email_confirmed_at) return reply({ error: "Sign in with the verified owner email." }, 401);

    const { action, product_id: productId, reference } = await request.json();
    if (typeof productId !== "string" || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(productId)) {
      return reply({ error: "Invalid product." }, 400);
    }
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: store } = await admin.from("stores").select("id")
      .eq("id", sandboxStore).eq("user_id", user.id).maybeSingle();
    if (!store) return reply({ error: "Sandbox is unavailable for this account." }, 403);

    if (action === "verify") {
      if (typeof reference !== "string" || !/^storvo-digital-test-[a-f0-9]{32}$/.test(reference)) {
        return reply({ error: "Invalid test reference." }, 400);
      }
      const { data: payment, error } = await admin.from("storvo_digital_sandbox_payments").select("*")
        .eq("reference", reference).eq("owner_id", user.id)
        .eq("store_id", store.id).eq("product_id", productId).maybeSingle();
      if (error || !payment) return reply({ error: "Test attempt unavailable." }, 404);

      const transaction = await paystack(key, "/transaction/verify/" + reference);
      if (!verifySandboxPayment(payment, transaction)) return reply({ status: "unverified" });
      const { data, error: signingError } = await admin.storage.from("storvo-private-downloads")
        .createSignedUrl(payment.object_path, 120, { download: payment.filename });
      if (signingError || !data?.signedUrl) return reply({ error: "Payment verified. The file is temporarily unavailable." }, 503);
      return reply({ status: "verified", download_url: data.signedUrl });
    }

    if (action !== "initialize") return reply({ error: "Invalid action." }, 400);
    const { data: product } = await admin.from("products").select("price")
      .eq("id", productId).eq("store_id", store.id).eq("product_type", "digital")
      .eq("is_active", false).maybeSingle();
    const { data: asset } = await admin.from("storvo_digital_assets").select("object_path,filename")
      .eq("product_id", productId).eq("store_id", store.id).maybeSingle();
    const amount = Math.round(Number(product?.price) * 100);
    if (!product || !asset || !Number.isSafeInteger(amount) || amount < 1 || amount > 2147483647) {
      return reply({ error: "Save the product as Draft with a price and attach a private file." }, 409);
    }

    const testReference = "storvo-digital-test-" + crypto.randomUUID().replaceAll("-", "");
    const metadata = { type: "storvo_digital_sandbox", store_id: store.id, product_id: productId, reference: testReference };
    const { error } = await admin.from("storvo_digital_sandbox_payments").insert({
      reference: testReference, owner_id: user.id, product_id: productId, store_id: store.id,
      email: user.email, amount_kobo: amount, object_path: asset.object_path, filename: asset.filename,
    });
    if (error) return reply({ error: "Could not record sandbox attempt." }, 503);

    const checkout = await paystack(key, "/transaction/initialize", {
      email: user.email, amount, currency: "NGN", reference: testReference,
      callback_url: localhost + "/dashboard/products/" + productId + "/edit",
      metadata: JSON.stringify(metadata),
    });
    if (checkout?.reference !== testReference ||
        typeof checkout.authorization_url !== "string" ||
        !/^https:\/\/checkout\.paystack\.com\/[A-Za-z0-9_-]+$/.test(checkout.authorization_url)) {
      return reply({ error: "Unable to open Paystack test checkout." }, 502);
    }
    return reply({ checkout_url: checkout.authorization_url });
  } catch {
    return reply({ error: "Sandbox temporarily unavailable." }, 503);
  }
});
