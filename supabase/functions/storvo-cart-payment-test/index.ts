import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { checkPayment, safeCheckoutUrl } from "./verify.ts";
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json",
};
const reply = (data: unknown, status=200) => new Response(JSON.stringify(data),{status,headers});
const table = "storvo_cart_payment_test";
const safeView = (row: any) => row ? {
  reference: row.reference, status: row.status, amount_kobo: row.amount_kobo, currency: row.currency,
  checkout_url: row.status === "pending" && safeCheckoutUrl(row.authorization_url) ? row.authorization_url : null,
  verified_at: row.verified_at, subtotal:row.subtotal, fee:row.fee, lines:row.lines, fulfilment:row.fulfilment,
} : null;

Deno.serve(async req => {
  if(req.method==="OPTIONS") return new Response(null,{headers});
  if(req.method!=="POST") return reply({error:"Method not allowed"},405);
  try {
    const token=req.headers.get("Authorization");
    if(!token?.startsWith("Bearer ")) return reply({error:"Sign in required"},401);
    const url=Deno.env.get("SUPABASE_URL")!;
    const auth=createClient(url,Deno.env.get("SUPABASE_ANON_KEY")!);
    const {data:{user},error:authError}=await auth.auth.getUser(token.slice(7));
    if(authError||!user?.email||!user.email_confirmed_at) return reply({error:"Verified email required"},401);
    const input=await req.json();
    const {action,store_id:storeId}=input;
    const testKey=Deno.env.get("PAYSTACK_TEST_SECRET_KEY");
    if(Deno.env.get("STORVO_MERCHANT_CONNECT_MODE")!=="test"||!testKey?.startsWith("sk_test_")||storeId!=="4e21f336-61e1-4baa-98ac-46800fb6956b"||storeId!==Deno.env.get("STORVO_PAYMENT_TEST_STORE_ID")) return reply({error:"Sandbox unavailable"},403);
    if(!["status","initialize","verify"].includes(action)) return reply({error:"Invalid action"},400);
    const admin=createClient(url,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const {data:store,error:storeError}=await admin.from("stores").select("id,user_id,is_active").eq("id",storeId).maybeSingle();
    if(storeError||!store||store.user_id!==user.id||!store.is_active) return reply({error:"Store unavailable"},404);
    const {data:account,error:accountError}=await admin.from("storvo_merchant_payment_accounts").select("subaccount_code,status").eq("store_id",storeId).eq("mode","test").maybeSingle();
    if(accountError||account?.status!=="connected"||!/^ACCT_[A-Za-z0-9]+$/.test(account.subaccount_code)) return reply({error:"Connect a test merchant account first"},409);
    const {data:existing,error:readError}=await admin.from(table).select("*").eq("store_id",storeId).maybeSingle();
    if(readError) return reply({error:"Sandbox ledger unavailable"},503);
    if(existing && (existing.created_by!==user.id || existing.subaccount_code!==account.subaccount_code)) return reply({error:"Sandbox record requires review"},409);
    const provider=async(path:string,body?:unknown)=>{
      const res=await fetch("https://api.paystack.co"+path,{method:body?"POST":"GET",headers:{Authorization:"Bearer "+testKey,"Content-Type":"application/json"},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(20000)});
      const result=await res.json();
      return res.ok&&result.status===true?result.data:null;
    };
    if(action==="status") return reply({test:safeView(existing)});
    if(action==="initialize"){
      if(existing) return reply({test:safeView(existing)});
      const sub=await provider("/subaccount/"+encodeURIComponent(account.subaccount_code));
      if(!sub||sub.domain!=="test"||sub.subaccount_code!==account.subaccount_code||sub.active!==true||sub.currency!=="NGN"||!/^\d+$/.test(String(sub.id))) return reply({error:"Unable to verify test subaccount"},409);
      const reference="storvo-cart-test-"+crypto.randomUUID().replaceAll("-","");
      const {data:reservedResult,error:reserveError}=await admin.rpc("storvo_reserve_cart_payment_test",{p_store_id:storeId,p_owner:user.id,p_reference:reference,p_subaccount:account.subaccount_code,p_provider_subaccount_id:String(sub.id),p_items:input.items,p_expected_total:input.expected_total,p_method:input.method,p_state:input.state??"",p_city:input.city??"",p_pickup_id:input.pickup_id??null});
      const reserved=Array.isArray(reservedResult)?reservedResult[0]:reservedResult;
      if(reserveError||!reserved) return reply({error:"Cart could not be reserved for testing. Check price, stock and delivery, then refresh status."},409);
      const initialized=await provider("/transaction/initialize",{
        email:user.email,amount:reserved.amount_kobo,currency:"NGN",reference,subaccount:account.subaccount_code,
        bearer:"subaccount",channels:["card"],callback_url:"http://localhost:5000/dashboard/cart-payment-test",
        metadata:JSON.stringify({type:"storvo_cart_test",store_id:storeId,reference}),
      });
      if(!initialized||initialized.reference!==reference||!safeCheckoutUrl(initialized.authorization_url)) return reply({error:"Initialization requires review. Refresh status; do not create another payment."},409);
      const {data:saved,error:saveError}=await admin.from(table).update({status:"pending",authorization_url:initialized.authorization_url}).eq("reference",reference).eq("status","initializing").select("*").maybeSingle();
      if(saveError||!saved) return reply({error:"Initialization requires review"},409);
      return reply({test:safeView(saved)});
    }
    if(!existing) return reply({error:"Initialize a test payment first"},409);
    if(existing.status==="verified") return reply({test:safeView(existing)});
    const transaction=await provider("/transaction/verify/"+encodeURIComponent(existing.reference));
    if(!transaction||transaction.status!=="success") return reply({test:safeView(existing),message:"No successful test transaction confirmed yet."});
    if(!checkPayment(transaction,existing)){
      await admin.from(table).update({status:"review"}).eq("reference",existing.reference).neq("status","verified");
      return reply({error:"Paystack response did not confirm every expected test payment detail. Manual review required."},409);
    }
    const {data:saved,error:saveError}=await admin.from(table).update({status:"verified",provider_transaction_id:String(transaction.id),verified_at:new Date().toISOString()}).eq("reference",existing.reference).neq("status","verified").select("*").maybeSingle();
    if(saveError) return reply({error:"Verification could not be recorded. Refresh status."},503);
    if(!saved){
      const {data:latest,error}=await admin.from(table).select("*").eq("reference",existing.reference).maybeSingle();
      if(error||latest?.status!=="verified")return reply({error:"Verification requires review"},409);
      return reply({test:safeView(latest)});
    }
    return reply({test:safeView(saved)});
  } catch { return reply({error:"Test payment service unavailable. Refresh status before retrying."},503); }
});
