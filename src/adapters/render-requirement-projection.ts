import type { ShotTarget } from "../contracts.js";
import type { CapabilityId } from "../media/capabilities.js";
import type { RealityGraph } from "../reality-graph.js";
import type { RenderRequirement } from "./render-plan.js";

export const FORGE_RENDER_REQUIREMENT_PROJECTION =
  "ForgeRenderRequirementProjection/v1" as const;

export interface ForgeRenderRequirementProjectionV1 {
  readonly contract: typeof FORGE_RENDER_REQUIREMENT_PROJECTION;
  readonly standing: "derived_projection";
  readonly worldId: string;
  readonly sceneId: string;
  readonly shotTargetId: string;
  readonly sourceEventIds: readonly string[];
  readonly requiredNodeIds: readonly string[];
  readonly requirement: RenderRequirement;
  readonly grantsAuthority: false;
}

function nonBlank(value: string, field: string): string {
  const normalized = value.trim();
  if (!normalized) throw new Error(field + " must be non-empty");
  return normalized;
}

function refs(values: readonly string[], field: string): readonly string[] {
  return Object.freeze(
    values.map((value, index) => nonBlank(value, field + "[" + index + "]"))
  );
}

export function projectRenderRequirement(input: {
  readonly graph: RealityGraph;
  readonly worldId: string;
  readonly shot: ShotTarget;
  readonly requirementId: string;
  readonly capabilityIds: readonly CapabilityId[];
  readonly inputAssetIds?: readonly string[];
  readonly outputKind: RenderRequirement["outputKind"];
  readonly sourceEventIds: readonly string[];
  readonly notes?: string;
}): ForgeRenderRequirementProjectionV1 {
  const worldId = nonBlank(input.worldId, "worldId");
  const requirementId = nonBlank(input.requirementId, "requirementId");
  const sceneId = nonBlank(input.shot.sceneId, "shot.sceneId");
  const shotTargetId = nonBlank(input.shot.id, "shot.id");

  if (input.capabilityIds.length === 0) {
    throw new Error("render requirement must declare at least one capability");
  }
  if (input.sourceEventIds.length === 0) {
    throw new Error("render requirement must preserve source event lineage");
  }

  const sourceEventIds = refs(input.sourceEventIds, "sourceEventIds");
  const eventById = new Map(input.graph.events().map(event => [event.id, event]));

  for (const eventId of sourceEventIds) {
    const event = eventById.get(eventId);
    if (!event) {
      throw new Error("render requirement references an unknown source event: " + eventId);
    }
    if (event.worldId !== worldId) {
      throw new Error("render requirement cannot cross world lineage");
    }
  }

  if (!input.graph.node(sceneId)) {
    throw new Error("render requirement scene is absent from Reality Graph");
  }

  const requiredNodeIds = refs(input.shot.requiredNodeIds, "shot.requiredNodeIds");
  for (const nodeId of requiredNodeIds) {
    if (!input.graph.node(nodeId)) {
      throw new Error("render requirement references an absent required node: " + nodeId);
    }
  }

  const requirement: RenderRequirement = Object.freeze({
    requirementId,
    capabilityIds: Object.freeze([...input.capabilityIds]),
    inputAssetIds: refs(input.inputAssetIds ?? [], "inputAssetIds"),
    outputKind: input.outputKind,
    ...(input.notes ? { notes: input.notes } : {}),
  });

  return Object.freeze({
    contract: FORGE_RENDER_REQUIREMENT_PROJECTION,
    standing: "derived_projection",
    worldId,
    sceneId,
    shotTargetId,
    sourceEventIds,
    requiredNodeIds,
    requirement,
    grantsAuthority: false,
  });
}
