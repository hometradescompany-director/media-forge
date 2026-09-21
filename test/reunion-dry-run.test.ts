import assert from "node:assert/strict";
import test from "node:test";

import { dryRunReunionProduction } from "../src/demo/reunion-dry-run.js";

test("runs a reunion plan without calling providers or changing canon", () => {
  const result = dryRunReunionProduction({
    synchronizedScenes: [{
      sceneId: "scene:table",
      durationMinutes: 30,
      humanPriority: 100,
      presence: {
        sceneId: "scene:table",
        mode: "ensemble_required",
        requiredPerformerIds: ["performer:a", "performer:b"],
        reason: "The performance depends on reciprocal timing.",
        declaredBy: "director:human",
      },
      availability: [
        {
          performerId: "performer:a",
          windows: [{ start: "2026-10-01T10:00:00Z", end: "2026-10-01T11:00:00Z" }],
        },
        {
          performerId: "performer:b",
          windows: [{ start: "2026-10-01T10:00:00Z", end: "2026-10-01T11:00:00Z" }],
        },
      ],
    }],
    shotGraph: {
      shots: ["shot:master", "shot:insert"],
      dependencies: [{
        fromShotId: "shot:master",
        toShotId: "shot:insert",
        reason: "Match action from the master.",
      }],
    },
    renderRequirements: [{
      requirementId: "render:insert",
      capabilityIds: ["image.edit.masked"],
      inputAssetIds: ["asset:plate"],
      outputKind: "image",
    }],
    providers: [{
      providerId: "provider:demo",
      modelId: "model:demo",
      routeKind: "hosted_service",
      standing: "production",
      capabilities: ["image.edit.masked"],
      commercialUse: {
        standing: "permitted",
        sourceRef: "https://example.invalid/provider-demo/terms",
        observedAt: "2026-09-22T00:00:00Z",
      },
    }],
  });

  assert.equal(result.scenePlan.allocations.length, 1);
  assert.deepEqual(result.shotOrder, ["shot:master", "shot:insert"]);
  assert.equal(result.renderPlan.steps.length, 1);
  assert.equal(result.exportReadiness.ready, true);
});
