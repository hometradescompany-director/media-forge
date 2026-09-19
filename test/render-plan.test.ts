import assert from "node:assert/strict";
import test from "node:test";

import { planRenderProviders } from "../src/adapters/render-plan.js";

test("selects providers from Media Forge capability vocabulary", () => {
  const plan = planRenderProviders(
    [{
      requirementId: "req:1",
      capabilityIds: ["video.generate", "reference.multimodalContinuity"],
      inputAssetIds: ["asset:reference"],
      outputKind: "video",
    }],
    [{
      providerId: "provider:z",
      capabilities: ["video.generate"],
    },{
      providerId: "provider:a",
      capabilities: ["video.generate", "reference.multimodalContinuity"],
    }]
  );

  assert.equal(plan.steps[0]?.providerId, "provider:a");
  assert.deepEqual(plan.unresolvedRequirementIds, []);
});

test("missing provider capability remains unresolved", () => {
  const plan = planRenderProviders(
    [{
      requirementId: "req:1",
      capabilityIds: ["master.sceneLinear.acescg"],
      inputAssetIds: [],
      outputKind: "video",
    }],
    []
  );

  assert.deepEqual(plan.unresolvedRequirementIds, ["req:1"]);
});
