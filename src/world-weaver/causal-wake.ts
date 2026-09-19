import type {
  EntityId,
  MediaForgeEvent,
  TransitionOperation,
  WorldState,
} from "../contracts.js";
import type { SpotlightProjection } from "./spotlight.js";

export type ContinuityWakeReason =
  | "direct-canonical-change"
  | "relationship-neighbour";

export interface ContinuityWakeRequest {
  /**
   * Only canonical events after this revision participate in the wake pass.
   */
  sinceRevisionExclusive: number;
  /**
   * Maximum graph distance a canonical change may wake through relationships.
   * Zero means direct changes only.
   */
  maxRelationshipDepth?: number;
  /**
   * Maximum off-screen entities promoted into the wake-priority set.
   */
  maxWakeEntities: number;
}

export interface ContinuityWakeItem {
  entityId: EntityId;
  reason: ContinuityWakeReason;
  distanceFromChange: number;
  sourceRevisions: readonly number[];
}

export interface ContinuityWakePlan {
  worldId: string;
  worldRevision: number;
  sinceRevisionExclusive: number;
  wakeItems: readonly ContinuityWakeItem[];
  wakeEntityIds: readonly EntityId[];
  sleepingEntityIds: readonly EntityId[];
  foregroundImpactEntityIds: readonly EntityId[];
}

interface ImpactSeed {
  entityId: EntityId;
  revision: number;
}

interface QueueEntry {
  entityId: EntityId;
  distance: number;
}

function canonicalRevision(event: MediaForgeEvent): number | undefined {
  switch (event.type) {
    case "world.created":
    case "entity.introduced":
    case "relationship.changed":
    case "canon.committed":
      return event.revision;
    default:
      return undefined;
  }
}

function operationEntityIds(operation: TransitionOperation): EntityId[] {
  if (operation.type === "entity.attribute.set") {
    return [operation.entityId];
  }

  return [
    operation.relationship.fromEntityId,
    operation.relationship.toEntityId,
  ];
}

function impactSeeds(
  worldId: string,
  stateRevision: number,
  events: readonly MediaForgeEvent[],
  sinceRevisionExclusive: number
): ImpactSeed[] {
  const seeds: ImpactSeed[] = [];

  for (const event of events) {
    if (event.worldId !== worldId) continue;

    const revision = canonicalRevision(event);
    if (revision === undefined || revision <= sinceRevisionExclusive) continue;

    if (revision > stateRevision) {
      throw new Error(
        `Wake event revision ${revision} is ahead of world revision ${stateRevision}`
      );
    }

    if (event.type === "entity.introduced") {
      seeds.push({ entityId: event.entityId, revision });
      continue;
    }

    if (event.type === "relationship.changed") {
      seeds.push(
        { entityId: event.relationship.fromEntityId, revision },
        { entityId: event.relationship.toEntityId, revision }
      );
      continue;
    }

    if (event.type === "canon.committed") {
      for (const operation of event.operations) {
        for (const entityId of operationEntityIds(operation)) {
          seeds.push({ entityId, revision });
        }
      }
    }
  }

  return seeds;
}

function buildAdjacency(
  state: WorldState
): ReadonlyMap<EntityId, readonly EntityId[]> {
  const adjacency = new Map<EntityId, Set<EntityId>>();

  for (const entityId of Object.keys(state.entities).sort()) {
    adjacency.set(entityId, new Set<EntityId>());
  }

  const relationships = Object.values(state.relationships).sort((a, b) =>
    a.id.localeCompare(b.id)
  );

  for (const relationship of relationships) {
    adjacency.get(relationship.fromEntityId)?.add(relationship.toEntityId);
    adjacency.get(relationship.toEntityId)?.add(relationship.fromEntityId);
  }

  return new Map(
    [...adjacency.entries()].map(([entityId, neighbours]) => [
      entityId,
      [...neighbours].sort(),
    ])
  );
}

function addSourceRevision(
  sources: Map<EntityId, Set<number>>,
  entityId: EntityId,
  revision: number
): void {
  const current = sources.get(entityId) ?? new Set<number>();
  current.add(revision);
  sources.set(entityId, current);
}

/**
 * Convert canonical state changes into off-screen continuity priorities.
 *
 * This derives attention only. It never mutates canon and never schedules more
 * work than the caller explicitly budgets.
 */
export function deriveContinuityWakePriorities(
  state: WorldState,
  spotlight: SpotlightProjection,
  events: readonly MediaForgeEvent[],
  request: ContinuityWakeRequest
): ContinuityWakePlan {
  if (spotlight.worldId !== state.worldId) {
    throw new Error("Spotlight belongs to another world");
  }
  if (spotlight.worldRevision !== state.revision) {
    throw new Error(
      `Spotlight revision ${spotlight.worldRevision} does not match world revision ${state.revision}`
    );
  }
  if (
    !Number.isInteger(request.sinceRevisionExclusive) ||
    request.sinceRevisionExclusive < 0 ||
    request.sinceRevisionExclusive > state.revision
  ) {
    throw new Error(
      "Wake starting revision must be an integer within current world history"
    );
  }
  if (
    !Number.isInteger(request.maxWakeEntities) ||
    request.maxWakeEntities < 0
  ) {
    throw new Error("Wake budget must be a non-negative integer");
  }

  const maxDepth =
    request.maxRelationshipDepth === undefined
      ? 1
      : request.maxRelationshipDepth;

  if (!Number.isInteger(maxDepth) || maxDepth < 0) {
    throw new Error("Wake relationship depth must be a non-negative integer");
  }

  const foreground = new Set(spotlight.visibleEntityIds);
  const offscreen = new Set(spotlight.offscreenEntityIds);
  const seeds = impactSeeds(
    state.worldId,
    state.revision,
    events,
    request.sinceRevisionExclusive
  );

  for (const seed of seeds) {
    if (!state.entities[seed.entityId]) {
      throw new Error(
        `Canonical wake event references unknown entity: ${seed.entityId}`
      );
    }
  }

  const adjacency = buildAdjacency(state);
  const bestDistance = new Map<EntityId, number>();
  const sourceRevisions = new Map<EntityId, Set<number>>();
  const queue: QueueEntry[] = [];

  for (const seed of seeds) {
    const prior = bestDistance.get(seed.entityId);
    if (prior === undefined || prior > 0) {
      bestDistance.set(seed.entityId, 0);
      queue.push({ entityId: seed.entityId, distance: 0 });
    }
    addSourceRevision(sourceRevisions, seed.entityId, seed.revision);
  }

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current || current.distance >= maxDepth) continue;

    const inheritedSources = sourceRevisions.get(current.entityId) ?? new Set();

    for (const neighbourId of adjacency.get(current.entityId) ?? []) {
      const nextDistance = current.distance + 1;
      const prior = bestDistance.get(neighbourId);

      for (const revision of inheritedSources) {
        addSourceRevision(sourceRevisions, neighbourId, revision);
      }

      if (prior === undefined || nextDistance < prior) {
        bestDistance.set(neighbourId, nextDistance);
        queue.push({ entityId: neighbourId, distance: nextDistance });
      }
    }
  }

  const foregroundImpactEntityIds = [...bestDistance.keys()]
    .filter((entityId) => foreground.has(entityId))
    .sort();

  const candidates = [...bestDistance.entries()]
    .filter(([entityId]) => offscreen.has(entityId))
    .map(([entityId, distanceFromChange]) => ({
      entityId,
      distanceFromChange,
      reason:
        distanceFromChange === 0
          ? ("direct-canonical-change" as const)
          : ("relationship-neighbour" as const),
      sourceRevisions: [
        ...(sourceRevisions.get(entityId) ?? new Set<number>()),
      ].sort((a, b) => a - b),
    }))
    .sort(
      (a, b) =>
        a.distanceFromChange - b.distanceFromChange ||
        a.entityId.localeCompare(b.entityId)
    );

  const wakeItems = candidates.slice(0, request.maxWakeEntities);
  const wakeEntityIds = wakeItems.map((item) => item.entityId);
  const wakeSet = new Set(wakeEntityIds);
  const sleepingEntityIds = spotlight.offscreenEntityIds.filter(
    (entityId) => !wakeSet.has(entityId)
  );

  return {
    worldId: state.worldId,
    worldRevision: state.revision,
    sinceRevisionExclusive: request.sinceRevisionExclusive,
    wakeItems,
    wakeEntityIds,
    sleepingEntityIds,
    foregroundImpactEntityIds,
  };
}
