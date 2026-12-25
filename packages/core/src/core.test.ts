import assert from "node:assert/strict";
import { test } from "node:test";
import { LANGUAGE_CODES, SCENARIOS, sampleCall, samplePlan, toIndianMobile, lastFour, maskPhone } from "./index.ts";
import type { CallRequest, CallType } from "./index.ts";

const request: CallRequest = {
  callType: "ask_info", chore: "Ask about the leaking tap", approved: null, userName: "Asha", contactName: "Ramesh",
  callLanguage: "hi", reportLanguage: "en", route: "phone", phoneNumber: "+91" + "9".repeat(10),
};

test("accepts Indian mobile numbers in the usual ways of writing them", () => {
  const bare = "9".repeat(10);
  for (const input of [bare, `0${bare}`, `91${bare}`, `+91 ${bare.slice(0, 5)}-${bare.slice(5)}`]) {
    assert.equal(toIndianMobile(input), `+91${bare}`);
  }
});

test("rejects anything else", () => {
  for (const input of ["", "12345", "1".repeat(10), "+1" + "9".repeat(10), "9".repeat(11), "९".repeat(10)]) {
    assert.equal(toIndianMobile(input), null, input);
  }
});

test("masks all but the last four digits", () => {
  assert.equal(maskPhone(lastFour("+91" + "9".repeat(6) + "1234")), "+91 ••••••1234");
});

test("asks a question when the chore is too short", () => {
  const plan = samplePlan({ ...request, chore: "plumber" });
  assert.equal(plan.clear, false);
  assert.ok(plan.question);
});

test("every opening line says it is automated, in both languages", () => {
  for (const callType of ["ask_info", "confirm", "check_done"] satisfies CallType[]) {
    assert.match(samplePlan({ ...request, callType, callLanguage: "en" }).openingLine, /automated/);
    assert.match(samplePlan({ ...request, callType, callLanguage: "hi" }).openingLine, /ऑटोमेटेड/);
  }
});

test("no sample call keeps the phone number", () => {
  for (const scenario of SCENARIOS) {
    const text = JSON.stringify(sampleCall(request, scenario, "1", "2026-12-26T00:00:00Z"));
    assert.ok(!text.includes(request.phoneNumber!), scenario);
  }
});

test("lines carry a meaning only when the languages differ", () => {
  for (const callLanguage of LANGUAGE_CODES) for (const reportLanguage of LANGUAGE_CODES) {
    const { lines } = sampleCall({ ...request, callLanguage, reportLanguage }, "answered", "1", "2026-12-26T00:00:00Z");
    assert.ok(lines.every((line) => (line.meaning === null) === (callLanguage === reportLanguage)));
  }
});

test("only a question call can end with an offer to approve", () => {
  const offer = (callType: CallType) => sampleCall({ ...request, callType }, "answered", "1", "x").report?.offer;
  assert.ok(offer("ask_info"));
  assert.equal(offer("confirm"), null);
  assert.equal(offer("check_done"), null);
});
