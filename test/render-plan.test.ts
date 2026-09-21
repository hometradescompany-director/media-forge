import assert from "node:assert/strict";
import test from "node:test";

import { planRenderProviders } from "../src/adapters/render-plan.js";
import { QWEN_IMAGE_2_1_SELF_HOSTED_PROFILE } from "../src/adapters/qwen-image-2-1.js";

const commercialPolicy = {
  intendedUse: "commercial",
  allowExperimental: true,
} as const;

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
      modelId: "model:z",
      routeKind: "hosted_service",
      standing: "production",
      capabilities: ["video.generate"],
      commercialUse: {
        standing: "permitted",
        sourceRef: "https://example.invalid/provider-z/terms",
        observedAt: "2026-09-22T00:00:00Z",
      },
    },{
      providerId: "provider:a",
      modelId: "model:a",
      routeKind: "hosted_service",
      standing: "production",
      capabilities: ["video.generate", "reference.multimodalContinuity"],
      commercialUse: {
        standing: "permitted",
        sourceRef: "https://example.invalid/provider-a/terms",
        observedAt: "2026-09-22T00:00:00Z",
      },
    }],
    commercialPolicy
  );

  assert.equal(plan.steps[0]?.providerId, "provider:a");
  assert.equal(plan.steps[0]?.commercialUseStanding, "permitted");
  assert.deepEqual(plan.unresolvedRequirementIds, []);
  assert.deepEqual(plan.rejections, []);
});

test("missing provider capability remains unresolved", () => {
  const plan = planRenderProviders(
    [{
      requirementId: "req:1",
      capabilityIds: ["master.sceneLinear.acescg"],
      inputAssetIds: [],
      outputKind: "video",
    }],
    [],
    commercialPolicy
  );

  assert.deepEqual(plan.unresolvedRequirementIds, ["req:1"]);
  assert.deepEqual(plan.rejections, []);
});

test("commercial routes fail closed when commercial use is unknown", () => {
  const plan = planRenderProviders(
    [{
      requirementId: "req:1",
      capabilityIds: ["image.generate"],
      inputAssetIds: [],
      outputKind: "image",
    }],
    [{
      providerId: "provider:unknown-rights",
      modelId: "model:unknown-rights",
      routeKind: "self_hosted",
      standing: "experimental",
      capabilities: ["image.generate"],
      commercialUse: {
        standing: "unknown",
        reason: "terms not yet checked",
      },
    }],
    commercialPolicy
  );

  assert.deepEqual(plan.unresolvedRequirementIds, ["req:1"]);
  assert.deepEqual(plan.rejections, [{
    requirementId: "req:1",
    providerId: "provider:unknown-rights",
    modelId: "model:unknown-rights",
    reason: "commercial_use_unknown",
  }]);
});

test("Qwen Image 2.1 self-hosted stays experimental and blocked for commercial use", () => {
  const plan = planRenderProviders(
    [{
      requirementId: "cropzero:qwen-benchmark",
      capabilityIds: ["image.generate", "image.edit.masked"],
      inputAssetIds: ["asset:reference"],
      outputKind: "image",
    }],
    [QWEN_IMAGE_2_1_SELF_HOSTED_PROFILE],
    commercialPolicy
  );

  assert.equal(QWEN_IMAGE_2_1_SELF_HOSTED_PROFILE.standing, "experimental");
  assert.equal(
    QWEN_IMAGE_2_1_SELF_HOSTED_PROFILE.commercialUse.standing,
    "separate_license_required",
  );
  assert.deepEqual(plan.steps, []);
  assert.deepEqual(plan.unresolvedRequirementIds, ["cropzero:qwen-benchmark"]);
  assert.deepEqual(plan.rejections, [{
    requirementId: "cropzero:qwen-benchmark",
    providerId: "qwen",
    modelId: "Qwen/Qwen-Image-2.1",
    reason: "commercial_license_required",
  }]);
});

test("Qwen Image 2.1 can be selected only for an explicit non-commercial experimental benchmark", () => {
  const plan = planRenderProviders(
    [{
      requirementId: "cropzero:qwen-benchmark",
      capabilityIds: ["image.generate", "image.edit.masked"],
      inputAssetIds: ["asset:reference"],
      outputKind: "image",
    }],
    [QWEN_IMAGE_2_1_SELF_HOSTED_PROFILE],
    {
      intendedUse: "non_commercial_research",
      allowExperimental: true,
    }
  );

  assert.equal(plan.steps[0]?.modelId, "Qwen/Qwen-Image-2.1");
  assert.equal(plan.steps[0]?.adapterStanding, "experimental");
  assert.equal(plan.steps[0]?.routeKind, "self_hosted");
  assert.equal(plan.steps[0]?.commercialUseStanding, "separate_license_required");
});

test("experimental providers remain unavailable when the caller has not opted in", () => {
  const plan = planRenderProviders(
    [{
      requirementId: "req:experimental",
      capabilityIds: ["image.generate"],
      inputAssetIds: [],
      outputKind: "image",
    }],
    [QWEN_IMAGE_2_1_SELF_HOSTED_PROFILE],
    {
      intendedUse: "non_commercial_research",
      allowExperimental: false,
    }
  );

  assert.deepEqual(plan.steps, []);
  assert.deepEqual(plan.rejections, [{
    requirementId: "req:experimental",
    providerId: "qwen",
    modelId: "Qwen/Qwen-Image-2.1",
    reason: "experimental_not_allowed",
  }]);
});
