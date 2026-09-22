import assert from "node:assert/strict";
import test from "node:test";

import type { ForgeMediaHandoffV1 } from "../src/contracts.js";
import type { RenderPlanStep } from "../src/adapters/render-plan.js";
import { createComputeWorkloadHandoff } from "../src/adapters/compute-workload-handoff.js";
import {
  FORGE_SWARM_COMPUTE_PROJECTION,
  projectSwarmComputeWorkload,
} from "../src/adapters/swarm-compute-projection.js";

const mediaHandoff: ForgeMediaHandoffV1 = {
  contract: "ForgeMediaHandoff/v1",
  handoffId: "forge-media:1",
  worldId: "world:x",
  continuityEventIds: ["event:scene"],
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

test("projects the bounded Forge workload into the current Swarm compute-placement shape", () => {
  const forgeHandoff = createComputeWorkloadHandoff({
    handoffId: "forge-compute:1",
    mediaHandoff,
    renderStep,
    shotTargetIds: ["shot:1"],
    sourceEventIds: ["event:scene"],
    createdAt: "2026-09-22T05:01:00Z",
  });

  const projection = projectSwarmComputeWorkload({
    handoff: forgeHandoff,
    acceptedAccelerators: ["gpu"],
    minimumMemoryBytes: 24_000,
    maximumQueueDepth: 4,
    maximumStartLatencyMs: 5_000,
  });

  assert.equal(projection.contract, FORGE_SWARM_COMPUTE_PROJECTION);
  assert.equal(projection.grantsAuthority, false);
  assert.deepEqual(projection.workload, {
    workloadRef: "forge-compute:1",
    capabilityRef: "image.generate",
    artifactRefs: ["asset:reference"],
    acceptedAccelerators: ["gpu"],
    minimumMemoryBytes: 24_000,
    maximumQueueDepth: 4,
    maximumStartLatencyMs: 5_000,
  });
});

test("fails closed rather than guessing how to collapse multiple media capabilities", () => {
  const forgeHandoff = createComputeWorkloadHandoff({
    handoffId: "forge-compute:2",
    mediaHandoff,
    renderStep: {
      ...renderStep,
      capabilityIds: ["image.generate", "reference.multimodalContinuity"],
    },
    shotTargetIds: ["shot:1"],
    sourceEventIds: ["event:scene"],
    createdAt: "2026-09-22T05:01:00Z",
  });

  assert.throws(
    () =>
      projectSwarmComputeWorkload({
        handoff: forgeHandoff,
        acceptedAccelerators: ["gpu"],
      }),
    /exactly one capability ref/
  );
});
