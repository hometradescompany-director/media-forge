import assert from "node:assert/strict";
import test from "node:test";

import {
  allowsAsynchronousCapture,
  missingRequiredPerformers,
  validatePresenceRequirement,
  type PresenceRequirement,
} from "../src/production/presence.js";

const ensemble: PresenceRequirement = {
  sceneId: "scene:table-read",
  mode: "ensemble_required",
  requiredPerformerIds: ["performer:troy", "performer:abed"],
  reason: "The scene depends on reciprocal timing and live reaction.",
  declaredBy: "director:human",
};

test("ensemble-required scenes cannot silently degrade to a proxy performance", () => {
  assert.equal(
    allowsAsynchronousCapture(ensemble, ["performer:troy"]),
    false
  );
  assert.deepEqual(
    missingRequiredPerformers(ensemble, ["performer:troy"]),
    ["performer:abed"]
  );
});

test("ensemble-required capture is allowed when the declared humans are present", () => {
  assert.equal(
    allowsAsynchronousCapture(ensemble, ["performer:troy", "performer:abed"]),
    true
  );
});

test("presence intent must carry a human-authored reason", () => {
  assert.throws(
    () =>
      validatePresenceRequirement({
        ...ensemble,
        reason: "",
      }),
    /human-authored reason/
  );
});

test("ensemble-required scenes need an actual ensemble", () => {
  assert.throws(
    () =>
      validatePresenceRequirement({
        ...ensemble,
        requiredPerformerIds: ["performer:troy"],
      }),
    /at least two performers/
  );
});
