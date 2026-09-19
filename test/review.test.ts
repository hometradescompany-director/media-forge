import assert from "node:assert/strict";
import test from "node:test";
import { requireHumanApproval } from "../src/production/review.js";

test("generated media cannot self-approve", () => {
  assert.throws(() => requireHumanApproval([], "asset:generated"), /No human approval/);
});
