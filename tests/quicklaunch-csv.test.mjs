import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCSV, readDrafts, validateDrafts } from "../src/lib/quicklaunchCsv.ts";

test("parses BOM, CRLF, escaped quotes, commas and multiline content", () => {
  assert.deepEqual(parseCSV('\uFEFFname,description,price\r\nTea,"A ""good"",\niced tea",3000\r\n'), [
    ["name","description","price"], ["Tea",'A "good",\niced tea',"3000"]
  ]);
});
test("invalid CSV rejects bad quoting and mismatched columns", () => {
  assert.throws(() => parseCSV('a,"b'));
  assert.throws(() => parseCSV('a,"b"x'));
  assert.throws(() => readDrafts("name,description,price\na,b","products"));
  assert.throws(() => readDrafts("name,price,price\na,50,100","products"));
});
test("product validation checks duplicate names, price and bounds", () => {
  const drafts = readDrafts("name,description,price\nTea,Cold,3000\nTEA,Hot,3000\nCoffee,Fresh,0", "products");
  assert.deepEqual(validateDrafts(drafts,"products"), ["","Duplicate name in this batch.","Enter a positive NGN price (no currency signs or commas)."]);
  assert.throws(() => readDrafts("name,price\n" + Array.from({length:21},(_,i)=>"Item"+i+",1").join("\n"), "products"));
});
test("quote service uses blank price and fixed/from prices must be positive", () => {
  const rows = readDrafts("name,description,price,pricing_type\nConsultation,Intro,,quote\nPlanning,Event,25000,from\nBooking,Event,1000,quote", "services");
  assert.deepEqual(validateDrafts(rows,"services"), ["","","Leave quote price blank."]);
});
