import assert from "node:assert/strict";
import { test } from "node:test";
import { createSarvam, SarvamError } from "./index.ts";

const reply = (body: unknown, status = 200) => (async () => Response.json(body, { status })) as typeof fetch;
const ask = { name: "x", system: "s", data: "private words", schema: {} };

test("errors never include the key or the user's words", async () => {
  const sarvam = createSarvam("secret-key", reply({ error: { message: "private words" } }, 500));
  await assert.rejects(sarvam.completeJson(ask), (error: SarvamError) => {
    assert.equal(error.status, 500);
    assert.ok(!/secret-key|private words/.test(error.message + error.stack));
    return true;
  });
});

test("rejects a chat reply that was cut off, or isn't JSON", async () => {
  const chat = (finish_reason: string, content: string) => createSarvam("k", reply({ choices: [{ finish_reason, message: { content } }] }));
  await assert.rejects(chat("length", "{}").completeJson(ask), /cut off/);
  await assert.rejects(chat("stop", "hello").completeJson(ask), /not JSON/);
  assert.deepEqual(await chat("stop", '{"a":1}').completeJson(ask), { a: 1 });
});

test("rejects a choice we didn't offer", async () => {
  const sarvam = createSarvam("k", reply({ answers: { answer: { choice: "toString" } } }));
  await assert.rejects(sarvam.decide("s", "q", { yes: "", no: "" }));
});

test("reports a lost connection", async () => {
  const sarvam = createSarvam("k", (async () => { throw new TypeError("fetch failed"); }) as typeof fetch);
  await assert.rejects(sarvam.transcribe(new Blob()), /could not be reached/);
});
