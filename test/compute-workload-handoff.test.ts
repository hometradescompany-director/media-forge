import assert from "node:assert/strict";
import test from "node:test";

import type { ForgeMediaHandoffV1 } from "../src/contracts.js";
import type { RenderPlanStep } from "../src/adapters/render-plan.js";
import {
  FORGE_COMPUTE_WORKLOAD_HANDOFF,
  createComputeWorkloadHandoff,
} from "../src/adapters/compute-workload-handoff.js";

const mediaHandoff: ForgeMediaHandoffV1 = {
  contract: "ForgeMediaHandoff/v1",
  handoffId: "forge-media:1",
  worldId: "world:x",
  continuityEventIds: ["event:scene", "event:hero"],
  shotTargets: [{
    id: "shot:1",
    sceneId: "scene:1",
    description: "Hero beneath the moon",
    requiredNodeIds: ["character:hero"],
  }],
  generatedAt: "2026-09-22T05:00:00Z",
};

const renderStep: RenderPlanStep = {
  requirementId: "render:shot:1",
  providerId: "media-provider:qwen",
  modelId: "model:image",
  routeKind: "self_hosted",
  adapterStanding: "experimental",
  commercialUseStanding: "separate_license_required",
  capabilityIds: ["image.generate"],
  inputAssetIds: ["asset:reference"],
  outputKind: "image",
};

test("projects a bounded compute workload without selecting the compute provider", () => {
  const handoff = createComputeWorkloadHandoff({
    handoffId: "forge-compute:1",
    mediaHandoff,
    renderStep,
    shotTargetIds: ["shot:1"],
    sourceEventIds: ["event:scene", "event:hero"],
    createdAt: "2026-09-22T05:01:00Z",
  });

  assert.equal(handoff.contract, FORGE_COMPUTE_WORKLOAD_HANDOFF);
  assert.equal(handoff.mediaProviderRef, "media-provider:qwen");
  assert.equal(handoff.authorityImplication, "none");
  assert.equal(handoff.containsPromptText, false);
  assert.equal(handoff.containsCredentials, false);
  assert.equal("computeProviderRef" in handoff, false);
});

test("fails closed when workload lineage was not present in the media handoff", () => {
  assert.throws(
    () =>
      createComputeWorkloadHandoff({
        handoffId: "forge-compute:2",
        mediaHandoff,
        renderStep,
        shotTargetIds: ["shot:1"],
        sourceEventIds: ["event:invented"],
        createdAt: "2026-09-22T05:01:00Z",
      }),
    /cannot invent source event lineage/
  );
});
