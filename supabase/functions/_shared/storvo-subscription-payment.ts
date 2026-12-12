import {provider} from "./storvo-live-payment.ts";
export const subscriptionReference=(ref:unknown):ref is string=>typeof ref==="string"&&/^storvo-sub-(test|live)-[a-f0-9]{32}$/.test(ref);
export function subscriptionKey(mode:string){
  const key=Deno.env.get(mode==="test"?"PAYSTACK_TEST_SECRET_KEY":"PAYSTACK_LIVE_SECRET_KEY");
  return ["test","live"].includes(mode)&&key?.startsWith(mode==="test"?"sk_test_":"sk_live_")?key:null;
}
export function checkSubscriptionPayment(data:any,row:any){
  if(!data||data.domain!==row.mode||data.status!=="success"||data.reference!==row.reference||data.amount!==row.amount_kobo||data.currency!=="NGN"||!/^\d+$/.test(String(data.id??"")))return false;
  let meta=data.metadata;
  if(typeof meta==="string"){try{meta=JSON.parse(meta);}catch{return false;}}
  const sub=data.subaccount;
  if(sub&&typeof sub==="object"&&(sub.id!=null||sub.subaccount_code!=null))return false;
  if(data.split&&typeof data.split==="object"&&Object.keys(data.split).length>0)return false;
  return meta?.type==="storvo_subscription_v2"&&meta.offer===row.offer&&meta.store_id===row.store_id&&meta.reference===row.reference&&
    typeof data.customer?.email==="string"&&data.customer.email.toLowerCase()===row.email.toLowerCase();
}
export const validPaidAt=(value:unknown):value is string=>typeof value==="string"&&Number.isFinite(Date.parse(value));
export async function finalizeSubscription(admin:any,key:string,row:any){
  if(row.status==="verified")return {status:"verified",expires_at:row.applied_expires_at};
  const data=await provider(key,"/transaction/verify/"+encodeURIComponent(row.reference));
  if(!data||data.status!=="success")return {status:"pending"};
  if(!checkSubscriptionPayment(data,row))throw new Error("Subscription verification requires review");
  const args={p_reference:row.reference,p_mode:row.mode,p_transaction_id:String(data.id),p_amount:data.amount,p_currency:data.currency};
  if(row.mode==="live"&&!validPaidAt(data.paid_at))throw new Error("Payment timestamp requires review");
  const {data:result,error}=row.mode==="live"?await admin.rpc("storvo_finalize_subscription_v2",{...args,p_paid_at:data.paid_at}):await admin.rpc("storvo_finalize_subscription",args);
  if(error||result?.status!=="verified")throw new Error("Subscription could not be finalized");
  return result;
}

