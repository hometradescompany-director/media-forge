import type {
  MediaForgeEvent,
  TransitionOperation,
  WorldState,
} from "../contracts.js";

function applyOperation(
  state: WorldState,
  operation: TransitionOperation
): WorldState {
  if (operation.type === "entity.attribute.set") {
    const entity = state.entities[operation.entityId];
    if (!entity) {
      throw new Error("Replay references unknown entity: " + operation.entityId);
    }

    return {
      ...state,
      entities: {
        ...state.entities,
        [entity.id]: {
          ...entity,
          attributes: {
            ...entity.attributes,
            [operation.key]: operation.value,
          },
        },
      },
    };
  }

  if (operation.relationship.worldId !== state.worldId) {
    throw new Error("Replay relationship belongs to another world");
  }

  return {
    ...state,
    relationships: {
      ...state.relationships,
      [operation.relationship.id]: operation.relationship,
    },
  };
}

function expectNextRevision(current: WorldState, revision: number): void {
  if (revision !== current.revision + 1) {
    throw new Error(
      "Replay revision gap: expected " +
        (current.revision + 1) +
        " but received " +
        revision
    );
  }
}

/**
 * Reconstruct canonical world state using only canonical state-changing events.
 * Proposal/evaluation events remain provenance, but do not alter canon.
 */
export function replayWorld(
  worldId: string,
  events: readonly MediaForgeEvent[]
): WorldState {
  let state: WorldState | undefined;

  for (const event of events) {
    if (event.worldId !== worldId) continue;

    if (event.type === "world.created") {
      if (state) throw new Error("World created more than once: " + worldId);
      state = {
        worldId,
        revision: 0,
        entities: {},
        relationships: {},
      };
      continue;
    }

    if (!state) {
      // Non-canonical proposal/evaluation history may legitimately be present
      // before this world's create event only if the journal is malformed.
      throw new Error("Replay event precedes world creation: " + event.type);
    }

    if (event.type === "entity.introduced") {
      expectNextRevision(state, event.revision);
      if (state.entities[event.entity.id]) {
        throw new Error("Replay duplicates entity: " + event.entity.id);
      }
      state = {
        ...state,
        revision: event.revision,
        entities: {
          ...state.entities,
          [event.entity.id]: event.entity,
        },
      };
      continue;
    }

    if (event.type === "relationship.changed") {
      expectNextRevision(state, event.revision);
      if (!state.entities[event.relationship.fromEntityId]) {
        throw new Error(
          "Replay relationship source missing: " +
            event.relationship.fromEntityId
        );
      }
      if (!state.entities[event.relationship.toEntityId]) {
        throw new Error(
          "Replay relationship target missing: " +
            event.relationship.toEntityId
        );
      }
      state = {
        ...state,
        revision: event.revision,
        relationships: {
          ...state.relationships,
          [event.relationship.id]: event.relationship,
        },
      };
      continue;
    }

    if (event.type === "canon.committed") {
      expectNextRevision(state, event.revision);
      let next = state;
      for (const operation of event.operations) {
        next = applyOperation(next, operation);
      }
      state = { ...next, revision: event.revision };
      continue;
    }

    // transition.proposed, transition.evaluated and scene.proposed are
    // provenance events only. They never mutate canonical replay state.
  }

  if (!state) throw new Error("No creation event found for world: " + worldId);
  return state;
}

export function serializeHistory(events: readonly MediaForgeEvent[]): string {
  return JSON.stringify(events);
}

export function parseHistory(serialized: string): MediaForgeEvent[] {
  const value: unknown = JSON.parse(serialized);
  if (!Array.isArray(value)) {
    throw new Error("Serialized history must be an array");
  }
  return value as MediaForgeEvent[];
}
