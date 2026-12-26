import assert from "node:assert/strict";
import { test } from "node:test";
import { nameLanguages } from "./languages.ts";
import type { Model } from "./model.ts";
import { agentVariables, isCallTime, readProgress } from "./real.ts";
import { translateLines } from "./report.ts";
import { samplePlan } from "./sample.ts";
import type { CallRequest } from "./types.ts";

const request: CallRequest = {
  callType: "ask_info", chore: "Fix the tap", approved: null, userName: "Asha", contactName: "Ramesh", callLanguage: "hi", reportLanguage: "hi", route: "phone", phoneNumber: null,
};
const start = new Date("2026-12-26T05:00:00Z");
const after = (seconds: number) => new Date(start.getTime() + seconds * 1000);
const seen = { connection: "connected", endedBy: "USER_ENDS", endedAt: after(60), messageCount: 3 };

test("follows a call from ringing to the end", () => {
  assert.equal(readProgress(null, 0, start, after(20)), "ringing");
  assert.equal(readProgress({ ...seen, endedAt: null }, 0, start, after(30)), "connected");
  assert.equal(readProgress(seen, 0, start, after(70)), "connected", "waits for the transcript");
  assert.equal(readProgress(seen, 2, start, after(70)), "connected", "waits for all of it");
  assert.equal(readProgress(seen, 3, start, after(70)), "ended");
  assert.equal(readProgress(seen, 0, start, after(121)), "ended", "but not for ever");
});

test("keeps no answer, busy, failed and voicemail apart from a conversation", () => {
  for (const connection of ["no_answer", "busy", "failed"]) assert.equal(readProgress({ ...seen, connection }, 0, start, after(30)), connection);
  assert.equal(readProgress({ ...seen, endedBy: "VOICEMAIL" }, 3, start, after(70)), "no_answer");
});

test("says so when nobody knows what happened", () => {
  assert.equal(readProgress(null, 0, start, after(601)), "unsure");
  assert.equal(readProgress({ ...seen, connection: "something new" }, 0, start, after(601)), "unsure");
});

test("only rings between 9 AM and 9 PM in India", () => {
  assert.equal(isCallTime(new Date("2026-12-26T03:29:59Z")), false);
  assert.equal(isCallTime(new Date("2026-12-26T03:30:00Z")), true);
  assert.equal(isCallTime(new Date("2026-12-26T15:29:59Z")), true);
  assert.equal(isCallTime(new Date("2026-12-26T15:30:00Z")), false);
  assert.equal(isCallTime(new Date("2026-12-26T18:45:00Z")), false);
});

test("Veer only hears approved terms on a confirm call", () => {
  const plan = samplePlan(request);
  assert.equal(agentVariables({ ...request, approved: "₹500" }, plan).approved, "none");
  assert.equal(agentVariables({ ...request, callType: "confirm", approved: "₹500" }, plan).approved, "₹500");
});

test("translates only the lines in another language", async () => {
  const model: Model = {
    completeJson: async () => ({ lines: [{ line: 1, meaning: "क" }, { line: 2, meaning: "हाँ, आऊँगा" }] }),
    decide: async () => "done",
  };
  const lines = await translateLines(model, request, [
    { who: "agent", text: "नमस्ते", language: "Hindi" }, { who: "contact", text: "ஆம், வருகிறேன்", language: "Tamil" },
  ]);
  assert.deepEqual(lines.map((line) => line.meaning), [null, "हाँ, आऊँगा"]);
});

test("works out the language when Sarvam doesn't say", () => {
  const named = nameLanguages([
    { text: "नमस्ते", language: "Hindi" }, { text: "ஆம்", language: "UNKNOWN" }, { text: "சரி", language: "Tamil" },
    { text: "yes ok", language: "UNKNOWN" }, { text: "होय", language: "UNKNOWN" }, { text: "धन्यवाद", language: "Marathi" }, { text: "हो", language: "UNKNOWN" },
  ]);
  assert.deepEqual(named.map((line) => line.language), ["Hindi", "Tamil", "Tamil", "English", "Marathi", "Marathi", "Marathi"]);
});
