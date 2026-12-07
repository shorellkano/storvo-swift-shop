import {createClient} from "https://esm.sh/@supabase/supabase-js@2";
import {liveApiKey,liveReference,verifySignature,finalizeVerified} from "../_shared/storvo-live-payment.ts";
// Staged only: do not replace the existing subscription webhook URL.
Deno.serve(async(req)=>{
  if(req.method!=="POST")return new Response("Method not allowed",{status:405});
  try{
    const key=liveApiKey();if(!key)return new Response("Not configured",{status:503});
    const bytes=new Uint8Array(await req.arrayBuffer());if(bytes.length>256000)return new Response("Too large",{status:413});
    if(!await verifySignature(bytes,req.headers.get("paystack-signature"),req.headers.get("x-paystack-signature"),Deno.env.get("PAYSTACK_LIVE_WEBHOOK_SIGNING_SECRET"),key))return new Response("Invalid signature",{status:401});
    const event=JSON.parse(new TextDecoder().decode(bytes));
    if(event.event!=="charge.success"||!liveReference(event.data?.reference))return new Response("OK",{status:200});
    const admin=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const {data:intent,error}=await admin.from("storvo_live_payment_intents").select("*").eq("reference",event.data.reference).maybeSingle();
    if(error)return new Response("Retry",{status:503});
    if(!intent)return new Response("Unknown payment",{status:404});
    const state=await finalizeVerified(admin,key,intent);
    return new Response(state==="pending"?"Retry":"OK",{status:state==="pending"?503:200});
  }catch{return new Response("Retry",{status:503});}
});
