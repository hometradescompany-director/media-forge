import type {
  EntityId,
  RelationshipId,
  WorldRelationship,
  WorldState,
} from "../contracts.js";

export interface SpotlightRequest {
  /**
   * Hard render / authoring budget. This limits the projection, never the world.
   */
  maxVisibleEntities: number;
  /**
   * Viewpoint or scene anchors, in priority order.
   */
  anchorEntityIds: readonly EntityId[];
  /**
   * Entities that must be visible if the projection is valid.
   */
  requiredEntityIds?: readonly EntityId[];
  /**
   * Maximum graph distance explored from anchors when filling spare slots.
   * Defaults to the full connected component.
   */
  maxRelationshipDepth?: number;
}

export interface SpotlightProjection {
  worldId: string;
  worldRevision: number;
  capacity: number;
  anchorEntityIds: readonly EntityId[];
  visibleEntityIds: readonly EntityId[];
  offscreenEntityIds: readonly EntityId[];
  visibleRelationshipIds: readonly RelationshipId[];
  hiddenEntityCount: number;
}

interface QueueEntry {
  entityId: EntityId;
  depth: number;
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

function visibleRelationshipIds(
  relationships: Readonly<Record<RelationshipId, WorldRelationship>>,
  visible: ReadonlySet<EntityId>
): RelationshipId[] {
  return Object.values(relationships)
    .filter(
      (relationship) =>
        visible.has(relationship.fromEntityId) &&
        visible.has(relationship.toEntityId)
    )
    .map((relationship) => relationship.id)
    .sort();
}

/**
 * Derive a bounded attention window from canonical world state.
 *
 * The projection never mutates, deletes, freezes, or demotes off-screen
 * entities. Visibility is a view concern only.
 */
export function projectSpotlight(
  state: WorldState,
  request: SpotlightRequest
): SpotlightProjection {
  if (
    !Number.isInteger(request.maxVisibleEntities) ||
    request.maxVisibleEntities <= 0
  ) {
    throw new Error("Spotlight capacity must be a positive integer");
  }

  const maxDepth =
    request.maxRelationshipDepth === undefined
      ? Number.MAX_SAFE_INTEGER
      : request.maxRelationshipDepth;

  if (!Number.isInteger(maxDepth) || maxDepth < 0) {
    throw new Error("Spotlight relationship depth must be a non-negative integer");
  }

  const anchors = dedupe(request.anchorEntityIds);
  const required = dedupe([
    ...anchors,
    ...(request.requiredEntityIds ?? []),
  ]);

  assertKnownEntities(state, anchors, "anchor");
  assertKnownEntities(state, required, "required");

  if (required.length > request.maxVisibleEntities) {
    throw new Error(
      `Spotlight requires ${required.length} entities but capacity is ${request.maxVisibleEntities}`
    );
  }

  const visible = new Set<EntityId>(required);
  const adjacency = buildAdjacency(state);
  const queue: QueueEntry[] = [];
  const visited = new Set<EntityId>();

  if (anchors.length === 0) {
    for (const entityId of Object.keys(state.entities).sort()) {
      if (visible.size >= request.maxVisibleEntities) break;
      visible.add(entityId);
    }
  } else {
    for (const entityId of anchors) {
      queue.push({ entityId, depth: 0 });
      visited.add(entityId);
    }

    while (queue.length > 0 && visible.size < request.maxVisibleEntities) {
      const current = queue.shift();
      if (!current || current.depth >= maxDepth) continue;

      for (const neighbourId of adjacency.get(current.entityId) ?? []) {
        if (!visited.has(neighbourId)) {
          visited.add(neighbourId);
          queue.push({ entityId: neighbourId, depth: current.depth + 1 });
        }

        if (visible.size < request.maxVisibleEntities) {
          visible.add(neighbourId);
        }
      }
    }
  }

  const visibleEntityIds = [...visible];
  const offscreenEntityIds = Object.keys(state.entities)
    .filter((entityId) => !visible.has(entityId))
    .sort();

  return {
    worldId: state.worldId,
    worldRevision: state.revision,
    capacity: request.maxVisibleEntities,
    anchorEntityIds: anchors,
    visibleEntityIds,
    offscreenEntityIds,
    visibleRelationshipIds: visibleRelationshipIds(
      state.relationships,
      visible
    ),
    hiddenEntityCount: offscreenEntityIds.length,
  };
}
