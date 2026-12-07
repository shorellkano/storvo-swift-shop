import assert from "node:assert/strict";
import {test} from "node:test";
import {parseProfile,validateProfileField,normalizeProfile} from "../src/lib/quicklaunchProfile.ts";
test("parses only supplied keys, keeping URL colons and skipping blanks",()=>{
  assert.deepEqual(parseProfile("Business name: A\r\nBusiness email: \r\nInstagram: https://instagram.com/example\nDescription: Open: daily"),{name:"A",instagram:"https://instagram.com/example",description:"Open: daily"});
});
test("rejects unknown or repeated fields",()=>{
  assert.throws(()=>parseProfile("Business name: A\nname: B"));
  assert.throws(()=>parseProfile("Password: example"));
  assert.throws(()=>parseProfile("Name: "));
});
test("validates email, social URL, hex and international phone",()=>{
  assert.equal(validateProfileField("email","hello@example.com"),"");
  assert.notEqual(validateProfileField("email","not-an-email"),"");
  assert.equal(validateProfileField("instagram","@example"),"");
  assert.equal(validateProfileField("instagram","https://www.instagram.com/example"),"");
  assert.notEqual(validateProfileField("instagram","https://example.org/example"),"");
  assert.notEqual(validateProfileField("instagram","javascript:alert(1)"),"");
  assert.equal(validateProfileField("color","#ABCDEF"),"");
  assert.notEqual(validateProfileField("color","red"),"");
  assert.equal(validateProfileField("phone","+234 801 234 5678"),"");
  assert.equal(normalizeProfile("phone","+234 801 234 5678"),"+2348012345678");
  assert.notEqual(validateProfileField("phone","08012345678"),"");
});
