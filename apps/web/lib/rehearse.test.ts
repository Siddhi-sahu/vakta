import assert from "node:assert/strict";
import { test } from "node:test";
import { isRehearsal } from "./rehearse.ts";

test("is off unless asked for", () => {
  assert.equal(isRehearsal({}), false);
  assert.equal(isRehearsal({ VAKTA_REHEARSE: "0", NODE_ENV: "production" }), false);
});

test("works in development", () => {
  assert.equal(isRehearsal({ VAKTA_REHEARSE: "1", NODE_ENV: "development" }), true);
});

test("is refused in production", () => {
  assert.throws(() => isRehearsal({ VAKTA_REHEARSE: "1", NODE_ENV: "production" }));
});
