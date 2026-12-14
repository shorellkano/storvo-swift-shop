import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const headers = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version", "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json" };
const respond = (data: unknown, status=200) => new Response(JSON.stringify(data), { status, headers });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null,{headers});
  if (req.method !== "POST") return respond({error:"Method not allowed"},405);
  try {
    const authorization=req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return respond({error:"Sign in required"},401);
    const url=Deno.env.get("SUPABASE_URL")!;
    const auth=createClient(url,Deno.env.get("SUPABASE_ANON_KEY")!);
    const {data:{user},error:authError}=await auth.auth.getUser(authorization.slice(7));
    if (authError || !user || !user.email_confirmed_at) return respond({error:"Sign in with a verified email"},401);
    const input=await req.json();
    const storeId=String(input.store_id??"");
    const bankCode=String(input.bank_code??"");
    const accountNumber=String(input.account_number??"");
    const businessName=String(input.business_name??"").trim();
    if (!/^[0-9a-f-]{36}$/i.test(storeId)||!/^\d{3,10}$/.test(bankCode)||!/^\d{10}$/.test(accountNumber)||businessName.length<1||businessName.length>100) return respond({error:"Check your business and bank details"},400);
    const pilotPayoutEnabled =
  Deno.env.get("STORVO_DIGITAL_PILOT_PAYOUT_ENABLED") === "true" &&
  storeId === "e9022d0b-eda4-4f12-beca-5b79050b8118";

const mode = pilotPayoutEnabled
  ? "live"
  : Deno.env.get("STORVO_MERCHANT_CONNECT_MODE");
        if (
      mode === "live" &&
      !pilotPayoutEnabled &&
      Deno.env.get("STORVO_MERCHANT_LIVE_ENABLED") !== "true"
    ) {
      return respond({ error: "Live bank connection unavailable" }, 503);
    }
    if (mode!=="test" && mode!=="live") return respond({error:"Bank connection is temporarily unavailable"},503);
    if (mode==="test" && storeId!==Deno.env.get("STORVO_PAYMENT_TEST_STORE_ID")) return respond({error:"Bank connection is temporarily unavailable"},503);
    const key=mode==="test"?Deno.env.get("PAYSTACK_TEST_SECRET_KEY"):Deno.env.get("PAYSTACK_LIVE_SECRET_KEY");
    if (!key || !key.startsWith(mode==="test"?"sk_test_":"sk_live_")) return respond({error:"Payment service not configured"},503);
    const admin=createClient(url,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const {data:store,error:storeError}=await admin.from("stores").select("id,user_id,is_active,paystack_subaccount_code").eq("id",storeId).maybeSingle();
    if (storeError||!store||store.user_id!==user.id||!store.is_active) return respond({error:"Store unavailable"},404);
    const {data:existing,error:existingError}=await admin.from("storvo_merchant_payment_accounts").select("subaccount_code,status").eq("store_id",storeId).eq("mode",mode).maybeSingle();
    if(existingError) return respond({error:"Payment configuration unavailable"},503);
    if(existing) return existing.status==="connected"?respond({subaccount_code:existing.subaccount_code,mode,already_connected:true}):respond({error:"Connection is pending review. Do not submit repeatedly."},409);
    if(mode==="live"&&store.paystack_subaccount_code) return respond({error:"Existing payout account requires Storvo verification before reconnecting"},409);
    const {data:subscription,error:subscriptionError}=await admin.from("subscriptions").select("plan,is_active,expires_at").eq("store_id",storeId).maybeSingle();
    if(subscriptionError) return respond({error:"Unable to determine subscription"},503);
    const isPro=subscription?.plan==="pro"&&subscription.is_active&&!!subscription.expires_at&&new Date(subscription.expires_at).getTime()>Date.now();
    // The client's percentage_charge is deliberately ignored. Online order
    // initialization will also compute the current fee for every transaction.
    const percentageCharge=isPro?0:1;
    // Reserve the store/mode before the external request, preventing duplicate concurrent connections.
    const {error:reservationError}=await admin.from("storvo_merchant_payment_accounts").insert({store_id:storeId,mode,created_by:user.id,status:"connecting"});
    if(reservationError)return respond({error:"Connection already in progress or requires review"},409);
    const provider=await fetch("https://api.paystack.co/subaccount",{method:"POST",headers:{Authorization:`Bearer ${key}`,"Content-Type":"application/json"},body:JSON.stringify({business_name:businessName,bank_code:bankCode,account_number:accountNumber,percentage_charge:percentageCharge})});
    const result=await provider.json();
    const code=result?.data?.subaccount_code;
    if(!provider.ok||result?.status!==true||typeof code!=="string"||!/^ACCT_[A-Za-z0-9]+$/.test(code))return respond({error:"Unable to connect bank account. Confirm the details with your bank."},400);
    const {data:saved,error:saveError}=await admin.from("storvo_merchant_payment_accounts").update({subaccount_code:code,status:"connected"}).eq("store_id",storeId).eq("mode",mode).eq("status","connecting").eq("created_by",user.id).select("store_id").maybeSingle();
    if(saveError||!saved)return respond({error:"Payment account requires support review. Do not submit repeatedly."},409);
    // Test connections must never update the public/live payout identifier.
    if(mode==="live"){
      const {error:syncError}=await admin.from("stores").update({paystack_subaccount_code:code}).eq("id",storeId).eq("user_id",user.id);
      if(syncError) return respond({error:"Account saved; contact support to finish connection"},503);
    }
    return respond({subaccount_code:code,mode,account_name:result.data.account_name,bank:result.data.bank});
  }catch{ return respond({error:"Payment service temporarily unavailable"},500); }
});

