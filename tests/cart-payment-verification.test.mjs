import assert from "node:assert/strict";
import {test} from "node:test";
import {checkPayment,safeCheckoutUrl} from "../supabase/functions/storvo-cart-payment-test/verify.ts";
const expected={reference:"storvo-cart-test-fixture",store_id:"fixture",subaccount_code:"ACCT_fixture",provider_subaccount_id:"42",amount_kobo:45300000,currency:"NGN"};
const verified={id:77,status:"success",domain:"test",reference:expected.reference,amount:45300000,currency:"NGN",metadata:{type:"storvo_cart_test",store_id:"fixture",reference:expected.reference},subaccount:{id:42,subaccount_code:"ACCT_fixture"}};
test("verifies a cart amount with delivery and a matching merchant",()=>assert.equal(checkPayment(verified,expected),true));
test("requires matching payment context and a confirmed subaccount",()=>{
  for(const patch of [{domain:"live"},{amount:45000000},{status:"pending"},{currency:"USD"},{metadata:{type:"storvo_isolated_test"}},{subaccount:{}}]){
    assert.equal(checkPayment({...verified,...patch},expected),false);
  }
});
test("restricts hosted checkout URL",()=>{assert.equal(safeCheckoutUrl("https://checkout.paystack.com/example"),true);assert.equal(safeCheckoutUrl("https://example.org"),false);});
