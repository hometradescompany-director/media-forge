import assert from "node:assert/strict";
import test from "node:test";

import {
  OPENAI_SORA_2_DEPRECATION_OBSERVATIONS,
  OPENAI_SORA_2_MODEL_IDS,
  assessProviderRoute,
  toAtlasProviderObservation,
  validateProviderModelLifecycleObservation,
  type ProviderModelLifecycleObservation,
  type ProviderServiceHealthObservation,
} from "../src/production/provider-lifecycle.js";

const healthyOpenAI: ProviderServiceHealthObservation = {
  observationId: "health:openai:healthy",
  providerId: "openai",
  standing: "healthy",
  observedAt: "2026-09-20T01:00:00Z",
  source: { kind: "provider_status", ref: "https://status.openai.com" },
};

test("captures every model explicitly named in the first-party Sora shutdown notice", () => {
  assert.deepEqual(
    OPENAI_SORA_2_DEPRECATION_OBSERVATIONS.map((item) => item.modelId),
    [...OPENAI_SORA_2_MODEL_IDS],
  );
  for (const observation of OPENAI_SORA_2_DEPRECATION_OBSERVATIONS) {
    assert.equal(observation.standing, "deprecated");
    assert.equal(observation.scheduledEndDate, "2026-09-24");
    assert.equal(observation.replacement.kind, "unknown");
    assert.deepEqual(validateProviderModelLifecycleObservation(observation), []);
  }
});

test("keeps deprecated Sora routable before shutdown while requiring migration", () => {
  const result = assessProviderRoute({
    providerId: "openai",
    modelId: "sora-2",
    onDate: "2026-09-20",
    lifecycleObservations: OPENAI_SORA_2_DEPRECATION_OBSERVATIONS,
    healthObservations: [healthyOpenAI],
  });

  assert.equal(result.routing, "caution");
  assert.equal(result.migrationRequired, true);
  assert.deepEqual(result.causes, ["model_deprecated"]);
});

test("fails closed on the published shutdown date without inventing a successor", () => {
  const result = assessProviderRoute({
    providerId: "openai",
    modelId: "sora-2-pro",
    onDate: "2026-09-24",
    lifecycleObservations: OPENAI_SORA_2_DEPRECATION_OBSERVATIONS,
    healthObservations: [healthyOpenAI],
  });

  assert.equal(result.routing, "blocked");
  assert.equal(result.migrationRequired, true);
  assert.deepEqual(result.causes, ["scheduled_shutdown_date_reached"]);

  const source = OPENAI_SORA_2_DEPRECATION_OBSERVATIONS.find(
    (item) => item.modelId === "sora-2-pro",
  )!;
  assert.deepEqual(source.replacement, {
    kind: "unknown",
    reason:
      "The first-party deprecation notice names the shutdown but does not name a successor video API/model.",
  });
});

test("keeps service health separate from model lifecycle", () => {
  const available: ProviderModelLifecycleObservation = {
    observationId: "provider-observation:example:model-a",
    providerId: "example",
    modelId: "model-a",
    capabilities: ["video.generate"],
    standing: "available",
    replacement: { kind: "not_applicable" },
    observedAt: "2026-09-20T00:00:00Z",
    source: { kind: "first_party_docs", ref: "https://example.invalid/models" },
  };
  const outage: ProviderServiceHealthObservation = {
    observationId: "health:example:outage",
    providerId: "example",
    standing: "unavailable",
    observedAt: "2026-09-20T01:00:00Z",
    source: { kind: "provider_status", ref: "https://example.invalid/status" },
  };

  const result = assessProviderRoute({
    providerId: "example",
    modelId: "model-a",
    onDate: "2026-09-20",
    lifecycleObservations: [available],
    healthObservations: [outage],
  });

  assert.equal(result.lifecycle, "available");
  assert.equal(result.serviceHealth, "unavailable");
  assert.equal(result.routing, "blocked");
  assert.deepEqual(result.causes, ["provider_service_unavailable"]);
});

test("unknown evidence stays unknown instead of becoming optimistic availability", () => {
  const result = assessProviderRoute({
    providerId: "example",
    modelId: "missing-model",
    onDate: "2026-09-20",
    lifecycleObservations: [],
    healthObservations: [],
  });

  assert.equal(result.routing, "unknown");
  assert.deepEqual(result.causes, ["lifecycle_unknown"]);
});

test("exports a bounded Atlas observation with no media, prompts, PII or authority", () => {
  const lifecycle = OPENAI_SORA_2_DEPRECATION_OBSERVATIONS[0]!;
  const envelope = toAtlasProviderObservation(lifecycle, healthyOpenAI);

  assert.equal(envelope.contract, "ForgeProviderObservation/v1");
  assert.equal(envelope.producerSoftwareId, "world-weaver");
  assert.equal(envelope.lifecycle.standing, "deprecated");
  assert.equal(envelope.serviceHealth, "healthy");
  assert.deepEqual(envelope.privacy, {
    containsRawMedia: false,
    containsPromptText: false,
    containsPii: false,
  });
  assert.equal(envelope.grantsAuthority, false);
});
