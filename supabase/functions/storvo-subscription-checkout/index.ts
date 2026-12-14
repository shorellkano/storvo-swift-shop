import {createClient} from "https://esm.sh/@supabase/supabase-js@2";
import {provider,checkoutUrl} from "../_shared/storvo-live-payment.ts";
import {subscriptionKey,finalizeSubscription} from "../_shared/storvo-subscription-payment.ts";
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization,x-client-info,apikey,content-type,x-supabase-client-platform,x-supabase-client-platform-version,x-supabase-client-runtime,x-supabase-client-runtime-version","Access-Control-Allow-Methods":"POST,OPTIONS","Content-Type":"application/json","Cache-Control":"no-store"};
const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
const view=(r:any)=>r?{reference:r.reference,offer:r.offer,amount_kobo:r.amount_kobo,status:r.status,mode:r.mode,expires_at:r.applied_expires_at,checkout_url:r.status==="pending"&&checkoutUrl(r.authorization_url)?r.authorization_url:null}:null;
Deno.serve(async(req)=>{
  if(req.method==="OPTIONS")return new Response(null,{headers});
  if(req.method!=="POST")return reply({error:"Method not allowed"},405);
  try{
    const bearer=req.headers.get("authorization");
    if(!bearer?.startsWith("Bearer "))return reply({error:"Sign in required"},401);
    const url=Deno.env.get("SUPABASE_URL")!;
    const auth=createClient(url,Deno.env.get("SUPABASE_ANON_KEY")!);
    const {data:{user},error:authError}=await auth.auth.getUser(bearer.slice(7));
    if(authError||!user?.email||!user.email_confirmed_at)return reply({error:"Verified email required"},401);
    const {action,mode,store_id:storeId,offer}=await req.json();
    if(!["test","live"].includes(mode)||!["status","initialize","verify"].includes(action)||typeof storeId!=="string")return reply({error:"Invalid request"},400);
    if(mode==="test"&&(storeId!=="4e21f336-61e1-4baa-98ac-46800fb6956b"||storeId!==Deno.env.get("STORVO_PAYMENT_TEST_STORE_ID")||Deno.env.get("STORVO_MERCHANT_CONNECT_MODE")!=="test"))return reply({error:"Sandbox unavailable"},403);
    const admin=createClient(url,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const {data:store,error:storeError}=await admin.from("stores").select("id,user_id,is_active").eq("id",storeId).maybeSingle();
    if(storeError||!store||store.user_id!==user.id||!store.is_active)return reply({error:"Store unavailable"},404);
    const key=subscriptionKey(mode);
    const pilotStore = Deno.env.get("STORVO_LIVE_SUBSCRIPTION_PILOT_STORE_ID");
    const publicRollout = Deno.env.get("STORVO_LIVE_SUBSCRIPTIONS_PUBLIC_ROLLOUT") === "true";
    const enabled = !!key && (mode === "test" ||
      ((publicRollout || storeId === pilotStore) &&
        Deno.env.get("STORVO_LIVE_SUBSCRIPTIONS_ENABLED") === "true"));
    const {data:latest,error:readError}=await admin.from("storvo_subscription_intents").select("*").eq("store_id",storeId).eq("owner_id",user.id).eq("mode",mode).order("created_at",{ascending:false}).limit(1).maybeSingle();
    if(readError)return reply({error:"Billing unavailable"},503);
    if(action==="status"){
      let launchAvailable=mode==="test";
      if(mode==="live"){
        const {count,error}=await admin.from("storvo_launch_circle_claims").select("owner_id",{count:"exact",head:true});
        const {data:claim,error:claimError}=await admin.from("storvo_launch_circle_claims").select("reference").eq("owner_id",user.id).maybeSingle();
        launchAvailable=!error&&!claimError&&!claim&&(count??100)<100;
      }
      return reply({enabled,launch_available:launchAvailable,payment:view(latest)});
    }
    if(action==="verify"){
      if(!key||!latest)return reply({error:"No payment to verify"},404);
      const result=await finalizeSubscription(admin,key,latest);
      return reply({payment:{...view(latest),status:result.status,expires_at:result.expires_at??null}});
    }
    if(!enabled||!key)return reply({error:"Subscription checkout not enabled"},503);
    if(!["monthly","annual","launch_circle"].includes(offer))return reply({error:"Invalid plan"},400);
    if(latest?.status==="pending"){
      const payment=view(latest);
      if(!payment.checkout_url)return reply({
        error:"The previous checkout link is unavailable. If you completed payment, verify it before contacting support.",
        payment,
      },409);
      return reply({payment});
    }
    if(mode==="test"&&latest?.status==="verified")return reply({payment:view(latest)});
    const reference="storvo-sub-"+mode+"-"+crypto.randomUUID().replaceAll("-","");
    const {data:row,error}=await admin.rpc("storvo_prepare_subscription",{p_store_id:storeId,p_owner:user.id,p_email:user.email,p_mode:mode,p_offer:offer,p_reference:reference});
    if(error||!row)return reply({error:"Unable to reserve plan. Refresh billing status."},409);
    const response=await provider(key,"/transaction/initialize",{email:row.email,amount:row.amount_kobo,currency:"NGN",reference,
      callback_url:mode==="test"?"http://localhost:5000/dashboard/settings":"https://app.storvo.co/dashboard/settings",
      metadata:JSON.stringify({type:"storvo_subscription_v2",offer:row.offer,store_id:storeId,reference})});
    if(!response||response.reference!==reference||!checkoutUrl(response.authorization_url))return reply({error:"Payment initialization requires review. Do not create another payment."},409);
    const {data:saved,error:saveError}=await admin.rpc("storvo_save_subscription_url",{p_reference:reference,p_url:response.authorization_url});
    if(saveError||!saved)return reply({error:"Payment initialization requires review"},409);
    return reply({payment:view({...row,authorization_url:response.authorization_url})});
  }catch{return reply({error:"Billing temporarily unavailable. Refresh status before retrying."},503);}
});
