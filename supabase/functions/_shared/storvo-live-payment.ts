export const liveReference=(value:unknown):value is string=>typeof value==="string"&&/^storvo-live-[a-f0-9]{32}$/.test(value);
export function checkoutUrl(value:unknown):value is string{
  if(typeof value!=="string")return false;
  try{const u=new URL(value);return u.protocol==="https:"&&u.hostname==="checkout.paystack.com"&&!u.username&&!u.password&&!u.port&&/^\/[A-Za-z0-9_-]+$/.test(u.pathname)&&!u.search&&!u.hash;}catch{return false;}
}
export function verifyLiveTransaction(data:any,intent:any){
  if(!data||data.domain!=="live"||data.status!=="success"||data.reference!==intent.reference||
    data.amount!==intent.amount_kobo||data.currency!=="NGN"||!/^\d+$/.test(String(data.id??"")))return false;
  let m=data.metadata;
  if(typeof m==="string"){try{m=JSON.parse(m);}catch{return false;}}
  if(m?.type!=="storvo_live_cart"||m.store_id!==intent.store_id||m.reference!==intent.reference)return false;
  const sub=data.subaccount;
  if(!sub||typeof sub!=="object")return false;
  if(sub.subaccount_code!=null&&sub.subaccount_code!==intent.subaccount_code)return false;
  if(sub.id!=null&&String(sub.id)!==intent.provider_subaccount_id)return false;
  if(!(sub.subaccount_code===intent.subaccount_code||(sub.id!=null&&String(sub.id)===intent.provider_subaccount_id)))return false;
  return typeof data.customer?.email==="string"&&data.customer.email.toLowerCase()===String(intent.customer?.email||"").toLowerCase();
}
export async function verifySignature(raw:Uint8Array,modern:string|null,legacy:string|null,signingSecret:string|undefined,apiKey:string,now=Math.floor(Date.now()/1000)){
  async function mac(secret:string,message:Uint8Array,hex:string){
    if(!/^[a-f0-9]{128}$/.test(hex))return false;
    const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-512"},false,["verify"]);
    const signature=Uint8Array.from(hex.match(/../g)!,h=>parseInt(h,16));
    return crypto.subtle.verify("HMAC",key,signature,message);
  }
  if(signingSecret||modern){
    if(!signingSecret?.startsWith("whsec_")||!modern)return false;
    const parts=modern.split(",").map(x=>x.trim());
    const ts=parts.filter(x=>x.startsWith("t="));
    if(ts.length!==1||!/^t=\d+$/.test(ts[0]))return false;
    const t=Number(ts[0].slice(2));if(!Number.isSafeInteger(t)||Math.abs(now-t)>300)return false;
    const prefix=new TextEncoder().encode(String(t)+".");const bytes=new Uint8Array(prefix.length+raw.length);bytes.set(prefix);bytes.set(raw,prefix.length);
    for(const part of parts.filter(x=>x.startsWith("v1="))){const m=/^v1=whk_[A-Za-z0-9_-]+:([a-f0-9]{128})$/.exec(part);if(m&&await mac(signingSecret,bytes,m[1]))return true;}
    return false;
  }
  return !!legacy&&apiKey.startsWith("sk_live_")&&await mac(apiKey,raw,legacy);
}

export function liveApiKey(){const key=Deno.env.get("PAYSTACK_LIVE_SECRET_KEY");return key?.startsWith("sk_live_")?key:null;}
export async function provider(key:string,path:string,body?:unknown){
  const res=await fetch("https://api.paystack.co"+path,{method:body?"POST":"GET",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(15000)});
  const result=await res.json();return res.ok&&result.status===true?result.data:null;
}
export async function finalizeVerified(admin:any,key:string,intent:any){
  if(intent.status==="finalized"||intent.status==="paid_review")return intent.status;
  const data=await provider(key,"/transaction/verify/"+encodeURIComponent(intent.reference));
  if(!data||data.status!=="success")return "pending";
  if(!verifyLiveTransaction(data,intent))throw new Error("Payment verification mismatch");
  const {data:result,error}=await admin.rpc("storvo_finalize_live_cart",{p_reference:intent.reference,p_provider_id:String(data.id),p_amount_kobo:data.amount,p_currency:data.currency,p_subaccount_code:intent.subaccount_code,p_provider_subaccount_id:intent.provider_subaccount_id});
  if(error||!result?.status)throw new Error("Finalisation unavailable");
  return result.status;
}


