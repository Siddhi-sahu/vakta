import assert from "node:assert/strict";
import { test } from "node:test";
import { sortSpoken, takeNumber } from "./spoken.ts";

test("takes out the phone number, however it was written", () => {
  for (const said of ["9800123456", "98001 23456", "+91 98001-23456", "098001 23456", "९८००१२३४५६"]) {
    const { phoneNumber, badNumber, rest } = takeNumber(`Call Ramesh on ${said}, at 11 for 500 rupees`);
    assert.equal(phoneNumber, "+919800123456", said);
    assert.equal(badNumber, false);
    assert.equal(rest, "Call Ramesh on … , at 11 for 500 rupees");
  }
});

test("understands a number written in words", () => {
  for (const said of [
    "nine eight zero zero one two three four five six", "Nine eight, zero zero, one two three, four five six", "98 double zero 123 four five six",
    "नौ आठ शून्य शून्य एक दो तीन चार पाँच छह", "नाइन एट डबल ज़ीरो वन टू थ्री फोर फाइव सिक्स",
  ]) {
    const { phoneNumber, rest } = takeNumber(`Call Ramesh on ${said}. Come at eleven`);
    assert.equal(phoneNumber, "+919800123456", said);
    assert.equal(rest, "Call Ramesh on … . Come at eleven");
  }
  assert.equal(takeNumber("nine eight zero zero one two three four").badNumber, true);
  for (const said of ["Come at one or two, with three or four people", "एक दो दिन में आ जाना, दोपहर को", "someone at noon"]) {
    assert.deepEqual(takeNumber(said), { phoneNumber: null, badNumber: false, rest: said });
  }
});

test("never guesses a number", () => {
  assert.deepEqual(takeNumber("Come on 26 December at 11, 500 rupees"), { phoneNumber: null, badNumber: false, rest: "Come on 26 December at 11, 500 rupees" });
  for (const said of ["980012345", "98001234567", "1800123456", "9800123456 or 9800123457"]) {
    const { phoneNumber, badNumber, rest } = takeNumber(`Call ${said}`);
    assert.equal(phoneNumber, null, said);
    assert.equal(badNumber, true, said);
    assert.ok(!/\d{4}/.test(rest));
  }
  assert.equal(takeNumber("9800123456, again 9800123456").phoneNumber, "+919800123456");
});

test("the model never sees the number, and a failure keeps the user's words", async () => {
  let seen = "";
  const model = { decide: async () => "", completeJson: async (request: unknown) => { seen += JSON.stringify(request); throw new Error(); } };
  const sorted = await sortSpoken(model, "Call Ramesh on 9800123456 about the tap");
  assert.ok(seen && !seen.includes("9800123456"));
  assert.deepEqual(sorted, { chore: "Call Ramesh on about the tap", contactName: null, phoneNumber: "+919800123456", badNumber: false, callLanguage: null });
});
