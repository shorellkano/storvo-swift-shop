import {createClient} from "https://esm.sh/@supabase/supabase-js@2";
import {liveApiKey,liveReference,provider,checkoutUrl,finalizeVerified} from "../_shared/storvo-live-payment.ts";
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization,x-client-info,apikey,content-type,x-supabase-client-platform,x-supabase-client-platform-version,x-supabase-client-runtime,x-supabase-client-runtime-version","Access-Control-Allow-Methods":"POST,OPTIONS","Content-Type":"application/json","Cache-Control":"no-store"};
const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
const table="storvo_live_payment_intents";
const uuid=(v:unknown)=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
Deno.serve(async(req)=>{
  if(req.method==="OPTIONS")return new Response(null,{headers});
  if(req.method!=="POST")return reply({error:"Method not allowed"},405);
  try{
    const raw=await req.text();if(raw.length>22000)return reply({error:"Invalid request"},400);
    const input=JSON.parse(raw);
    const admin=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const key=liveApiKey();
    if(input.action==="status"){
      if(!key||!liveReference(input.reference))return reply({error:"Payment unavailable"},404);
      const {data:row,error}=await admin.from(table).select("*").eq("reference",input.reference).maybeSingle();
      if(error||!row)return reply({error:"Payment unavailable"},404);
      const status=await finalizeVerified(admin,key,row);
      let order_number=null;
      if(status==="finalized"){
        const {data:updated,error:readError}=await admin.from(table).select("order_id").eq("reference",row.reference).single();
        if(readError||!updated?.order_id)throw new Error("Order unavailable");
        const {data:order,error:orderError}=await admin.from("orders").select("order_number").eq("id",updated.order_id).single();
        if(orderError||!order)throw new Error("Order unavailable");
        order_number=order.order_number;
      }
      const {data:store}=await admin.from("stores").select("slug").eq("id",row.store_id).maybeSingle();
      return reply({status,order_number,slug:store?.slug||null});
    }
    if(input.action!=="initialize"||!key||Deno.env.get("STORVO_LIVE_CART_ENABLED")!=="true")return reply({error:"Online checkout is not enabled"},503);
    if(!uuid(input.store_id)||!uuid(input.request_id))return reply({error:"Invalid checkout"},400);
    const {data:ready,error:readyError}=await admin.rpc("storvo_live_cart_ready",{p_store_id:input.store_id});
    if(readyError||ready!==true)return reply({error:"Online checkout is not available for this store"},503);
    const {data:previous,error:previousError}=await admin.from(table).select("reference,status,authorization_url").eq("store_id",input.store_id).eq("request_id",input.request_id).maybeSingle();
    if(previousError)throw new Error("Checkout unavailable");
    if(previous)return reply({reference:previous.reference,status:previous.status,checkout_url:previous.status==="pending"&&checkoutUrl(previous.authorization_url)?previous.authorization_url:null});
    const {data:account,error:accountError}=await admin.from("storvo_merchant_payment_accounts").select("subaccount_code,status").eq("store_id",input.store_id).eq("mode","live").maybeSingle();
    if(accountError||account?.status!=="connected"||!/^ACCT_[A-Za-z0-9]+$/.test(account.subaccount_code))return reply({error:"Merchant account unavailable"},503);
    const sub=await provider(key,"/subaccount/"+encodeURIComponent(account.subaccount_code));
    if(!sub||sub.domain!=="live"||sub.active!==true||sub.is_verified!==true||sub.currency!=="NGN"||sub.subaccount_code!==account.subaccount_code||!/^\d+$/.test(String(sub.id)))return reply({error:"Merchant settlement unavailable"},503);
    const reference="storvo-live-"+crypto.randomUUID().replaceAll("-","");
    const {data:intent,error:reservationError}=await admin.rpc("storvo_create_live_cart_intent",{p_store_id:input.store_id,p_request_id:input.request_id,p_reference:reference,p_subaccount:account.subaccount_code,p_provider_subaccount_id:String(sub.id),p_items:input.items,p_expected_total:input.expected_total,p_method:input.method,p_customer:input.customer,p_pickup_id:input.pickup_id??null});
    if(reservationError||!intent)return reply({error:"Unable to prepare checkout. Review stock, address and prices, or resume the previous payment."},409);
    const response=await provider(key,"/transaction/initialize",{email:intent.customer.email,amount:intent.amount_kobo,currency:"NGN",reference,subaccount:intent.subaccount_code,transaction_charge:intent.platform_fee_kobo,bearer:"subaccount",callback_url:"https://app.storvo.co/payment-return",metadata:JSON.stringify({type:"storvo_live_cart",store_id:intent.store_id,reference})});
    if(!response||response.reference!==reference||!checkoutUrl(response.authorization_url))return reply({error:"Payment initialization requires review. Do not create another payment."},409);
    const {data:saved,error:saveError}=await admin.rpc("storvo_save_live_cart_checkout",{p_reference:reference,p_checkout_url:response.authorization_url});
    if(saveError||saved!==true)throw new Error("Checkout requires review");
    return reply({reference,status:"pending",checkout_url:response.authorization_url});
  }catch{return reply({error:"Payment service unavailable. Check existing payment status before retrying."},503);}
});
