import assert from "node:assert/strict";
import {test} from "node:test";
import {checkPayment,safeCheckoutUrl} from "../supabase/functions/storvo-payment-test/verify.ts";
const expected={reference:"storvo-test-example",store_id:"example-store",subaccount_code:"ACCT_test",provider_subaccount_id:"555",amount_kobo:100000,currency:"NGN"};
const valid={id:123,status:"success",domain:"test",reference:expected.reference,amount:100000,currency:"NGN",metadata:{type:"storvo_isolated_test",store_id:expected.store_id,reference:expected.reference},subaccount:{subaccount_code:"ACCT_test",id:555}};
test("accepts matching provider verification and structured metadata",()=>assert.equal(checkPayment(valid,expected),true));
test("accepts JSON metadata and a matching subaccount ID",()=>assert.equal(checkPayment({...valid,metadata:JSON.stringify(valid.metadata),subaccount:{id:555}},expected),true));
test("rejects incomplete or mismatched verification records",()=>{
  for(const patch of [{status:"pending"},{domain:"live"},{amount:999},{currency:"USD"},{reference:"other"},{metadata:{}},{subaccount:{}},{subaccount:{id:555,subaccount_code:"ACCT_other"}}])
    assert.equal(checkPayment({...valid,...patch},expected),false);
});
test("checkout URL restricted to HTTPS Paystack host",()=>{
  assert.equal(safeCheckoutUrl("https://checkout.paystack.com/example"),true);
  assert.equal(safeCheckoutUrl("http://checkout.paystack.com/example"),false);
  assert.equal(safeCheckoutUrl("https://example.org"),false);
});
