import assert from "node:assert/strict";
import {test} from "node:test";
import {createHmac} from "node:crypto";
import {verifyLiveTransaction,verifySignature,checkoutUrl} from "../supabase/functions/_shared/storvo-live-payment.ts";
const intent={reference:"storvo-live-fixture",store_id:"store",amount_kobo:55350000,subaccount_code:"ACCT_fixture",provider_subaccount_id:"42",customer:{email:"customer@example.com"}};
const payment={id:100,domain:"live",status:"success",reference:intent.reference,amount:intent.amount_kobo,currency:"NGN",metadata:{type:"storvo_live_cart",store_id:intent.store_id,reference:intent.reference},subaccount:{id:42,subaccount_code:"ACCT_fixture"},customer:{email:"customer@example.com"}};
test("verifies complete provider payment details",()=>assert.equal(verifyLiveTransaction(payment,intent),true));
test("requires actual live payment and matching amount/subaccount/customer",()=>{
  for(const patch of [{domain:"test"},{amount:1000},{status:"pending"},{subaccount:{}},{customer:{email:"other@example.com"}}])assert.equal(verifyLiveTransaction({...payment,...patch},intent),false);
});
test("verifies documented legacy and timestamped signing formats with fixture secrets",async()=>{
  const key="sk_live_fixture",secret="whsec_fixture",now=1796660000,raw=new TextEncoder().encode('{"event":"fixture"}');
  const legacy=createHmac("sha512",key).update(raw).digest("hex");
  assert.equal(await verifySignature(raw,null,legacy,undefined,key,now),true);
  const modern=createHmac("sha512",secret).update(now+".").update(raw).digest("hex");
  assert.equal(await verifySignature(raw,"t="+now+",v1=whk_fixture:"+modern,null,secret,key,now),true);
  assert.equal(await verifySignature(raw,"t="+now+",v1=whk_fixture:"+modern,null,secret,key,now+301),false);
});
test("accepts hosted checkout links",()=>{assert.equal(checkoutUrl("https://checkout.paystack.com/example"),true);assert.equal(checkoutUrl("https://example.org"),false);});
