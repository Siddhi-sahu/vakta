import assert from "node:assert/strict";
import { test } from "node:test";
import { finishCall, parsePlanInput, planCall, practiceCall, translateLines, writeReport } from "./index.ts";
import type { CallRequest, Model } from "./index.ts";

const phone = "9".repeat(10);
const request: CallRequest = {
  callType: "ask_info", chore: "Ask about the leaking tap", approved: null, userName: "Asha", contactName: "Ramesh",
  callLanguage: "hi", reportLanguage: "en", route: "phone", phoneNumber: `+91${phone}`,
};
const said = [{ who: "agent" as const, text: "क्या आप आ सकते हैं?" }, { who: "contact" as const, text: "हाँ, पाँच सौ लगेंगे।" }];
const plan = { clear: true, question: "", topicForCall: "नल के बारे में", topicForUser: "About the tap.", goals: [{ forCall: "समय", forUser: "When" }] };
const report = { headline: "h", summary: "s", facts: [], nextStep: "Tell {संपर्क}", offer: "₹500" };

/** Answers each kind of question with a fixed reply, and remembers what it was sent. */
function fake(replies: Record<string, unknown>, outcome: string | Error = "done", offer = "yes") {
  const seen: { name: string; data: unknown }[] = [];
  const model: Model = {
    async completeJson({ name, data }) {
      seen.push({ name, data });
      const reply = replies[name];
      if (reply === undefined || reply instanceof Error) throw reply ?? new Error(name);
      return reply;
    },
    async decide(_state, question) {
      if (outcome instanceof Error) throw outcome;
      return question.includes("offer") ? offer : outcome;
    },
  };
  return { model, seen };
}

test("accepts a good request, and cleans it", () => {
  const input = { ...request, chore: "  ask \n about  it ", phoneNumber: phone, fromCallId: null };
  const parsed = parsePlanInput(input);
  assert.equal(parsed?.chore, "ask about it");
  assert.equal(parsed?.phoneNumber, `+91${phone}`);
  assert.ok(!("approved" in parsed!), "the browser can't set approved terms");
});

test("rejects bad requests", () => {
  const good = { ...request, fromCallId: null };
  for (const change of [
    { chore: "" }, { chore: "x".repeat(501) }, { userName: 5 }, { contactName: " " }, { callLanguage: "fr" }, { reportLanguage: "toString" },
    { callType: "sell" }, { phoneNumber: "123" }, { phoneNumber: null }, { fromCallId: "../x" }, { callType: "confirm" },
  ]) assert.equal(parsePlanInput({ ...good, ...change }), null, JSON.stringify(change));
  assert.equal(parsePlanInput(null), null);
});

test("the opening line always says it is automated, and never gets the phone number", async () => {
  const { model, seen } = fake({ call_plan: plan });
  const result = await planCall(model, request);
  assert.match(result.openingLine, /^नमस्ते, मैं वीर हूँ, एक ऑटोमेटेड असिस्टेंट। Asha की तरफ़ से बात करनी थी। विषय है: नल। /);
  assert.match(result.openingLineMeaning!, /automated assistant.*about the tap\. Is/);
  assert.ok(!JSON.stringify(seen).includes(phone));
});

test("asks a question only for a new, unclear chore", async () => {
  const { model } = fake({ call_plan: { ...plan, clear: false, question: "Which tap?" } });
  assert.equal((await planCall(model, request)).question, "Which tap?");
  assert.equal((await planCall(model, { ...request, callType: "check_done" })).clear, true);
});

test("tries a bad reply once more, then gives up", async () => {
  const { model, seen } = fake({ call_plan: { clear: true } });
  await assert.rejects(planCall(model, request));
  assert.equal(seen.length, 2);
});

test("keeps an offer only when one was made and the call wasn't a failure", async () => {
  const offer = async (model: Model, more = {}) => (await writeReport(model, { ...request, ...more }, said)).offer;
  assert.equal(await offer(fake({ call_report: report }).model), "₹500");
  assert.equal(await offer(fake({ call_report: report }, "done", "no").model), null);
  assert.equal(await offer(fake({ call_report: report }, "not_done").model), null);
  assert.equal(await offer(fake({ call_report: report }).model, { callType: "confirm" }), null);
});

test("keeps only facts the contact stated, and fills in their name", async () => {
  const facts = [{ line: 1, label: "a", value: "x" }, { line: 2, label: "b", value: "y" }, { line: 9, label: "c", value: "z" }];
  const result = await writeReport(fake({ call_report: { ...report, facts } }).model, request, said);
  assert.deepEqual(result.facts, [{ label: "b", value: "y" }]);
  assert.equal(result.nextStep, "Tell Ramesh");
});

test("rejects words that switch script halfway", async () => {
  const { model, seen } = fake({ call_report: { ...report, headline: "र" + "amesh ने कहा" } });
  await assert.rejects(writeReport(model, request, said), /mixed scripts/);
  assert.equal(seen.length, 2);
});

test("still reports when the outcome can't be judged", async () => {
  const result = await writeReport(fake({ call_report: report }, new Error("down")).model, request, said);
  assert.equal(result.outcome, null);
  assert.equal(result.headline, "h");
});

test("a failed report or translation still shows the conversation", async () => {
  const result = await finishCall(fake({}).model, request, said, true);
  assert.equal(result.report, null);
  assert.deepEqual(result.lines, said.map((line) => ({ ...line, meaning: null })));
});

test("matches translations by line number", async () => {
  const { model } = fake({ translation: { lines: [{ line: 2, meaning: "two" }, { line: 1, meaning: "one" }] } });
  assert.deepEqual((await translateLines(model, request, said)).map((line) => line.meaning), ["one", "two"]);
});

test("calls that never connect use no model", async () => {
  const { model, seen } = fake({});
  const opening = { ...plan, callType: "ask_info" as const, question: null, task: "", goals: [], goalsForUser: [], openingLine: "hi", openingLineMeaning: null };
  for (const scenario of ["no_answer", "busy", "failed"] as const) {
    assert.deepEqual(await practiceCall(model, request, opening, scenario), { status: scenario, report: null, lines: [] });
  }
  assert.equal(seen.length, 0);
});
