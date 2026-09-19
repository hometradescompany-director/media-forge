import type { EntityId, WorldState } from "../contracts.js";
import type { SpotlightProjection } from "./spotlight.js";

export type ContinuityWorkReason =
  | "explicit-priority"
  | "spotlight-neighbour"
  | "world-overflow";

export interface ContinuityBudgetRequest {
  /**
   * Maximum number of off-screen entities to actively evaluate in this pass.
   * Zero is valid: persistence does not require continuous simulation.
   */
  maxBackgroundEntities: number;
  /**
   * Off-screen entities that should receive background continuity work first.
   * This is priority, not authority: the plan never mutates canon itself.
   */
  priorityEntityIds?: readonly EntityId[];
  /**
   * Maximum relationship distance used when ordering entities around the
   * current spotlight. Defaults to the full connected component.
   */
  maxRelationshipDepth?: number;
}

export interface ContinuityWorkItem {
  entityId: EntityId;
  reason: ContinuityWorkReason;
  distanceFromSpotlight?: number;
}

export interface ContinuityWorkPlan {
  worldId: string;
  worldRevision: number;
  foregroundEntityIds: readonly EntityId[];
  backgroundWork: readonly ContinuityWorkItem[];
  deferredEntityIds: readonly EntityId[];
  totalEntityCount: number;
}

function dedupe(ids: readonly EntityId[]): EntityId[] {
  const seen = new Set<EntityId>();
  const result: EntityId[] = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }
  return result;
}

function assertKnownEntities(
  state: WorldState,
  ids: readonly EntityId[],
  label: string
): void {
  for (const id of ids) {
    if (!state.entities[id]) {
      throw new Error(`Unknown ${label} entity: ${id}`);
    }
  }
}

function buildAdjacency(
  state: WorldState
): ReadonlyMap<EntityId, readonly EntityId[]> {
  const adjacency = new Map<EntityId, Set<EntityId>>();

  for (const id of Object.keys(state.entities).sort()) {
    adjacency.set(id, new Set<EntityId>());
  }

  const relationships = Object.values(state.relationships).sort((a, b) =>
    a.id.localeCompare(b.id)
  );

  for (const relationship of relationships) {
    adjacency.get(relationship.fromEntityId)?.add(relationship.toEntityId);
    adjacency.get(relationship.toEntityId)?.add(relationship.fromEntityId);
  }

  return new Map(
    [...adjacency.entries()].map(([id, neighbours]) => [
      id,
      [...neighbours].sort(),
    ])
  );
}

function relationshipDistances(
  state: WorldState,
  sourceIds: readonly EntityId[],
  maxDepth: number
): ReadonlyMap<EntityId, number> {
  const adjacency = buildAdjacency(state);
  const distance = new Map<EntityId, number>();
  const queue: EntityId[] = [];

  for (const sourceId of sourceIds) {
    distance.set(sourceId, 0);
    queue.push(sourceId);
  }

  while (queue.length > 0) {
    const currentId = queue.shift();
    if (!currentId) continue;

    const currentDistance = distance.get(currentId);
    if (currentDistance === undefined || currentDistance >= maxDepth) continue;

    for (const neighbourId of adjacency.get(currentId) ?? []) {
      if (distance.has(neighbourId)) continue;
      distance.set(neighbourId, currentDistance + 1);
      queue.push(neighbourId);
    }
  }

  return distance;
}

/**
 * Plan bounded continuity work around a spotlight without shrinking canon.
 *
 * This function schedules attention only. It does not advance time, simulate
 * entities, emit canon events, or mutate WorldState.
 */
export function planContinuityWork(
  state: WorldState,
  spotlight: SpotlightProjection,
  request: ContinuityBudgetRequest
): ContinuityWorkPlan {
  if (spotlight.worldId !== state.worldId) {
    throw new Error("Spotlight belongs to another world");
  }
  if (spotlight.worldRevision !== state.revision) {
    throw new Error(
      `Spotlight revision ${spotlight.worldRevision} does not match world revision ${state.revision}`
    );
  }
  if (
    !Number.isInteger(request.maxBackgroundEntities) ||
    request.maxBackgroundEntities < 0
  ) {
    throw new Error(
      "Background continuity budget must be a non-negative integer"
    );
  }

  const maxDepth =
    request.maxRelationshipDepth === undefined
      ? Number.MAX_SAFE_INTEGER
      : request.maxRelationshipDepth;

  if (!Number.isInteger(maxDepth) || maxDepth < 0) {
    throw new Error(
      "Continuity relationship depth must be a non-negative integer"
    );
  }

  const foregroundEntityIds = dedupe(spotlight.visibleEntityIds);
  const foreground = new Set(foregroundEntityIds);
  assertKnownEntities(state, foregroundEntityIds, "foreground");

  const priorityEntityIds = dedupe(request.priorityEntityIds ?? []);
  assertKnownEntities(state, priorityEntityIds, "priority");

  const priorities = new Set(
    priorityEntityIds.filter((entityId) => !foreground.has(entityId))
  );

  const distances = relationshipDistances(
    state,
    foregroundEntityIds,
    maxDepth
  );

  const offscreen = Object.keys(state.entities)
    .filter((entityId) => !foreground.has(entityId))
    .sort();

  const candidates = offscreen.map((entityId) => {
    const isPriority = priorities.has(entityId);
    const distance = distances.get(entityId);

    const reason: ContinuityWorkReason = isPriority
      ? "explicit-priority"
      : distance !== undefined
        ? "spotlight-neighbour"
        : "world-overflow";

    return {
      entityId,
      reason,
      distanceFromSpotlight: distance,
      rankPriority: isPriority ? 0 : 1,
      rankDistance: distance ?? Number.MAX_SAFE_INTEGER,
    };
  });

  candidates.sort(
    (a, b) =>
      a.rankPriority - b.rankPriority ||
      a.rankDistance - b.rankDistance ||
      a.entityId.localeCompare(b.entityId)
  );

  const selected = candidates.slice(0, request.maxBackgroundEntities);
  const selectedIds = new Set(selected.map((item) => item.entityId));

  const backgroundWork: ContinuityWorkItem[] = selected.map((item) => ({
    entityId: item.entityId,
    reason: item.reason,
    ...(item.distanceFromSpotlight === undefined
      ? {}
      : { distanceFromSpotlight: item.distanceFromSpotlight }),
  }));

  const deferredEntityIds = offscreen.filter(
    (entityId) => !selectedIds.has(entityId)
  );

  return {
    worldId: state.worldId,
    worldRevision: state.revision,
    foregroundEntityIds,
    backgroundWork,
    deferredEntityIds,
    totalEntityCount: Object.keys(state.entities).length,
  };
}
