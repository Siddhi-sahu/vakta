import assert from "node:assert/strict";
import { test } from "node:test";
import { createCaller, type OutgoingCall } from "./calls.ts";

const config = { apiKey: "secret", orgId: "o", workspaceId: "w", appId: "a", appVersion: 3, connectionId: "c", agentPhone: "+910000000000" };
const call: OutgoingCall = { phoneNumber: "+919999999999", openingLine: "Namaste", startLanguage: "Hindi", variables: { chore: "tap" } };

/** A pretend Sarvam, which also counts what it was sent. */
function pretend(answer: () => Response | Promise<Response>) {
  const sent: { url: string; init: RequestInit }[] = [];
  const caller = createCaller(config, (async (url: string, init: RequestInit) => {
    sent.push({ url, init });
    return answer();
  }) as typeof fetch);
  return { sent, caller };
}

test("sends exactly what Sarvam documents", async () => {
  const { sent, caller } = pretend(() => Response.json({ attempt_id: "one" }));
  assert.deepEqual(await caller.placeCall(call), { result: "placed", attemptId: "one" });
  assert.equal(sent[0]!.url, "https://apps.sarvam.ai/api/outbounds/v1/orgs/o/workspaces/w/outbounds");
  assert.deepEqual(JSON.parse(String(sent[0]!.init.body)), {
    app_config: {
      app_id: "a", app_version: 3, connection_config: { connection_id: "c", agent_phone_number: "+910000000000" },
      agent_variables: { chore: "tap" }, app_overrides: { initial_bot_message: "Namaste", initial_language_name: "Hindi" },
    },
    user_config: { user_phone_number: "+919999999999" },
  });
});

for (const [name, answer, result] of [
  ["a server error", () => new Response("", { status: 503 }), "unsure"],
  ["a timeout", () => Promise.reject(new DOMException("", "TimeoutError")), "unsure"],
  ["a 408", () => new Response("", { status: 408 }), "unsure"],
  ["a reply without an ID", () => Response.json({}), "unsure"],
  ["a bad number", () => new Response("", { status: 422 }), "refused"],
  ["too many calls", () => new Response("", { status: 429 }), "refused"],
] as [string, () => Response | Promise<Response>, string][]) {
  test(`never dials again after ${name}`, async () => {
    const { sent, caller } = pretend(answer);
    assert.equal((await caller.placeCall(call)).result, result);
    assert.equal(sent.length, 1);
  });
}

const item = { attempt_id: "one", interaction_id: "20261226/x", connectivity_status: "connected", ended_by: "USER_ENDS", end_datetime: "2026-12-26T05:00:00", num_messages: 3, user_contact: "+919999999999" };

test("finds a call by ID, or by number when the ID was lost", async () => {
  const { sent, caller } = pretend(() => Response.json({ items: [{ ...item, attempt_id: "zero", user_contact: "+918888888888" }, item] }));
  const since = new Date("2026-12-26T04:58:00Z");
  const found = await caller.findAttempt({ attemptId: "one", phoneNumber: "+919999999999", since });
  assert.equal(found?.endedAt?.toISOString(), "2026-12-26T05:00:00.000Z");
  assert.equal((await caller.findAttempt({ attemptId: null, phoneNumber: "+919999999999", since }))?.attemptId, "one");
  assert.equal(await caller.findAttempt({ attemptId: "two", phoneNumber: "+919999999999", since }), null);
  assert.ok(!sent[0]!.url.includes("9999999999"), "the number is never in an address");
});

test("reads a transcript in several languages", async () => {
  const { caller } = pretend(() => Response.json({ messages: [
    { role: "assistant", content: "नमस्ते", language_name: "Hindi" }, { role: "user", content: " வணக்கம் ", language_name: "Tamil" }, { role: "tool", content: "x" }, { role: "user", content: "" },
  ] }));
  assert.deepEqual(await caller.getTranscript("20261226/x"), [
    { who: "agent", text: "नमस्ते", language: "Hindi" }, { who: "contact", text: "வணக்கம்", language: "Tamil" },
  ]);
});
