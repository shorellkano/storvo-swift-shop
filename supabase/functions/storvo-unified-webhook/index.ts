import {digitalReference,finalizeDigitalPayment} from "../_shared/storvo-digital-payment.ts";
import {createClient} from "https://esm.sh/@supabase/supabase-js@2";
import {liveApiKey,liveReference,verifySignature,finalizeVerified} from "../_shared/storvo-live-payment.ts";
import {subscriptionReference,finalizeSubscription} from "../_shared/storvo-subscription-payment.ts";
// Staged live dispatcher. The old legacy subscription webhook remains intact
// until outstanding legacy references are reconciled and cutover is approved.
Deno.serve(async(req)=>{
  if(req.method!=="POST")return new Response("Method not allowed",{status:405});
  try{
    const key=liveApiKey();if(!key)return new Response("Not configured",{status:503});
    const raw=new Uint8Array(await req.arrayBuffer());if(raw.length>256000)return new Response("Too large",{status:413});
    if(!await verifySignature(raw,req.headers.get("paystack-signature"),req.headers.get("x-paystack-signature"),Deno.env.get("PAYSTACK_LIVE_WEBHOOK_SIGNING_SECRET"),key))return new Response("Invalid signature",{status:401});
    const event=JSON.parse(new TextDecoder().decode(raw));
    if(event.event!=="charge.success")return new Response("OK",{status:200});
    const reference=event.data?.reference;
    const admin=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    if(digitalReference(reference)){
      const {data:row,error}=await admin.from("storvo_digital_payment_intents").select("*").eq("reference",reference).maybeSingle();
      if(error||!row)return new Response("Retry",{status:503});
      const order=await finalizeDigitalPayment(admin,key,row);
      return new Response(order?"OK":"Retry",{status:order?200:503});
    }
    if(liveReference(reference)){
      const {data:row,error}=await admin.from("storvo_live_payment_intents").select("*").eq("reference",reference).maybeSingle();
      if(error||!row)return new Response("Retry",{status:503});
      const result=await finalizeVerified(admin,key,row);
      return new Response(result==="pending"?"Retry":"OK",{status:result==="pending"?503:200});
    }
    if(subscriptionReference(reference)&&reference.startsWith("storvo-sub-live-")){
      const {data:row,error}=await admin.from("storvo_subscription_intents").select("*").eq("reference",reference).eq("mode","live").maybeSingle();
      if(error||!row)return new Response("Retry",{status:503});
      const result=await finalizeSubscription(admin,key,row);
      return new Response(result.status==="verified"?"OK":"Retry",{status:result.status==="verified"?200:503});
    }
    // Do not acknowledge old Pro payments as processed by the new handler.
    if(typeof reference==="string"&&reference.startsWith("pro_"))return new Response("Legacy subscription requires reconciliation",{status:503});
    return new Response("OK",{status:200});
  }catch{return new Response("Retry",{status:503});}
});
