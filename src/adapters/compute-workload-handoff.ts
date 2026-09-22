import type { ForgeMediaHandoffV1 } from "../contracts.js";
import type { RenderPlanStep } from "./render-plan.js";

export const FORGE_COMPUTE_WORKLOAD_HANDOFF =
  "ForgeComputeWorkloadHandoff/v1" as const;

export interface ForgeComputeWorkloadHandoffV1 {
  readonly contract: typeof FORGE_COMPUTE_WORKLOAD_HANDOFF;
  readonly handoffId: string;
  readonly worldId: string;
  readonly sourceMediaHandoffId: string;
  readonly requirementId: string;
  readonly shotTargetIds: readonly string[];
  readonly sourceEventIds: readonly string[];
  readonly mediaProviderRef: string;
  readonly modelRef: string;
  readonly capabilityRefs: readonly string[];
  readonly inputArtifactRefs: readonly string[];
  readonly outputKind: RenderPlanStep["outputKind"];
  readonly createdAt: string;
  readonly authorityImplication: "none";
  readonly containsPromptText: false;
  readonly containsCredentials: false;
}

function nonBlank(value: string, field: string): string {
  const normalized = value.trim();
  if (!normalized) throw new Error(field + " must be non-empty");
  return normalized;
}

function validTime(value: string, field: string): number {
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) {
    throw new Error(field + " must be a valid ISO-8601 value");
  }
  return parsed;
}

function refs(values: readonly string[], field: string): readonly string[] {
  return Object.freeze(
    values.map((value, index) => nonBlank(value, field + "[" + index + "]"))
  );
}

export function createComputeWorkloadHandoff(input: {
  readonly handoffId: string;
  readonly mediaHandoff: ForgeMediaHandoffV1;
  readonly renderStep: RenderPlanStep;
  readonly shotTargetIds: readonly string[];
  readonly sourceEventIds: readonly string[];
  readonly createdAt: string;
}): ForgeComputeWorkloadHandoffV1 {
  const createdAtMs = validTime(input.createdAt, "createdAt");
  const mediaGeneratedAtMs = validTime(
    input.mediaHandoff.generatedAt,
    "mediaHandoff.generatedAt"
  );
  if (createdAtMs < mediaGeneratedAtMs) {
    throw new Error("compute workload handoff cannot predate its media handoff");
  }

  const sourceEventIds = refs(input.sourceEventIds, "sourceEventIds");
  if (sourceEventIds.length === 0) {
    throw new Error("compute workload handoff must preserve source event lineage");
  }

  const continuityEvents = new Set(input.mediaHandoff.continuityEventIds);
  for (const eventId of sourceEventIds) {
    if (!continuityEvents.has(eventId)) {
      throw new Error("compute workload handoff cannot invent source event lineage");
    }
  }

  const shotTargetIds = refs(input.shotTargetIds, "shotTargetIds");
  if (shotTargetIds.length === 0) {
    throw new Error("compute workload handoff must reference at least one shot target");
  }

  const knownShots = new Set(input.mediaHandoff.shotTargets.map(shot => shot.id));
  for (const shotId of shotTargetIds) {
    if (!knownShots.has(shotId)) {
      throw new Error("compute workload handoff references a shot outside the media handoff");
    }
  }

  return Object.freeze({
    contract: FORGE_COMPUTE_WORKLOAD_HANDOFF,
    handoffId: nonBlank(input.handoffId, "handoffId"),
    worldId: nonBlank(input.mediaHandoff.worldId, "mediaHandoff.worldId"),
    sourceMediaHandoffId: nonBlank(
      input.mediaHandoff.handoffId,
      "mediaHandoff.handoffId"
    ),
    requirementId: nonBlank(input.renderStep.requirementId, "renderStep.requirementId"),
    shotTargetIds,
    sourceEventIds,
    mediaProviderRef: nonBlank(input.renderStep.providerId, "renderStep.providerId"),
    modelRef: nonBlank(input.renderStep.modelId, "renderStep.modelId"),
    capabilityRefs: refs(input.renderStep.capabilityIds, "renderStep.capabilityIds"),
    inputArtifactRefs: refs(
      input.renderStep.inputAssetIds,
      "renderStep.inputAssetIds"
    ),
    outputKind: input.renderStep.outputKind,
    createdAt: input.createdAt,
    authorityImplication: "none",
    containsPromptText: false,
    containsCredentials: false,
  });
}
