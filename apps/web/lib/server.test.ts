import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import { indianDay, oldestKept } from "./limits.ts";
import { decrypt, encrypt } from "./secret-text.ts";

const key = randomBytes(32).toString("base64");

test("encrypts and decrypts, differently each time", () => {
  const one = encrypt("number", key, "asha");
  assert.notEqual(one, encrypt("number", key, "asha"));
  assert.ok(!one.includes("number"));
  assert.equal(decrypt(one, key, "asha"), "number");
});

test("refuses another owner, another key, or changed text", () => {
  const secret = encrypt("number", key, "asha");
  assert.throws(() => decrypt(secret, key, "ravi"));
  assert.throws(() => decrypt(secret, randomBytes(32).toString("base64"), "asha"));
  assert.throws(() => decrypt(secret.slice(0, -2) + "AA", key, "asha"));
  assert.throws(() => decrypt("v1.a.b", key, "asha"));
  assert.throws(() => encrypt("number", "short", "asha"), /32 bytes/);
});

test("the day changes at midnight in India", () => {
  assert.equal(indianDay(new Date("2026-12-26T18:29:59Z")), "2026-12-26");
  assert.equal(indianDay(new Date("2026-12-26T18:30:00Z")), "2026-12-27");
});

test("keeps calls for 30 days", () => {
  assert.equal(oldestKept(new Date("2026-12-31T00:00:00Z")).toISOString(), "2026-12-01T00:00:00.000Z");
});
