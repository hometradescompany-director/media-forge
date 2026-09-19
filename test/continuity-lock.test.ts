import assert from "node:assert/strict";
import test from "node:test";
import { checkContinuityLock } from "../src/production/continuity-lock.js";

test("continuity drift becomes a finding, not an automatic rewrite", () => {
  const result = checkContinuityLock({
    lockId:"lock:1", nodeId:"character:a", fieldPath:"wardrobe.coat",
    expectedValue:"blue", reason:"Established in prior shot", declaredBy:"script:supervisor"
  },"red");
  assert.equal(result?.observedValue,"red");
  assert.equal(result?.expectedValue,"blue");
});
