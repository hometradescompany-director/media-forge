import assert from "node:assert/strict";
import test from "node:test";

import type { MediaForgeEvent, WorldState } from "./contracts.js";
import { deriveContinuityWakePriorities } from "./world-weaver/causal-wake.js";
import { projectSpotlight } from "./world-weaver/spotlight.js";

function world(): WorldState {
  return {
    worldId: "world:wake",
    revision: 4,
    entities: {
      a: { id: "a", worldId: "world:wake", kind: "character", name: "A", attributes: {} },
      b: { id: "b", worldId: "world:wake", kind: "character", name: "B", attributes: {} },
      c: { id: "c", worldId: "world:wake", kind: "character", name: "C", attributes: {} },
      d: { id: "d", worldId: "world:wake", kind: "character", name: "D", attributes: {} },
      e: { id: "e", worldId: "world:wake", kind: "character", name: "E", attributes: {} },
    },
    relationships: {
      ab: { id: "ab", worldId: "world:wake", fromEntityId: "a", toEntityId: "b", type: "knows", attributes: {} },
      bc: { id: "bc", worldId: "world:wake", fromEntityId: "b", toEntityId: "c", type: "knows", attributes: {} },
      cd: { id: "cd", worldId: "world:wake", fromEntityId: "c", toEntityId: "d", type: "knows", attributes: {} },
    },
  };
}

function events(): MediaForgeEvent[] {
  return [
    { type: "world.created", worldId: "world:wake", revision: 0, at: "2026-09-20T00:00:00Z" },
    {
      type: "entity.introduced",
      worldId: "world:wake",
      entityId: "c",
      entity: { id: "c", worldId: "world:wake", kind: "character", name: "C", attributes: {} },
      revision: 1,
      at: "2026-09-20T00:01:00Z",
    },
    {
      type: "canon.committed",
      worldId: "world:wake",
      proposalId: "p:1",
      evaluationId: "e:1",
      revision: 4,
      operations: [
        { type: "entity.attribute.set", entityId: "c", key: "mood", value: "angry" },
      ],
      at: "2026-09-20T00:04:00Z",
    },
  ];
}

test("directly changed offscreen entity wakes first", () => {
  const state = world();
  const spotlight = projectSpotlight(state, {
    maxVisibleEntities: 2,
    anchorEntityIds: ["a"],
    maxRelationshipDepth: 1,
  });

  const wake = deriveContinuityWakePriorities(state, spotlight, events(), {
    sinceRevisionExclusive: 3,
    maxRelationshipDepth: 1,
    maxWakeEntities: 2,
  });

  assert.equal(wake.wakeItems[0]?.entityId, "c");
  assert.equal(wake.wakeItems[0]?.reason, "direct-canonical-change");
  assert.equal(wake.wakeItems[0]?.distanceFromChange, 0);
});

test("bounded wake cone does not wake the whole world", () => {
  const state = world();
  const spotlight = projectSpotlight(state, {
    maxVisibleEntities: 2,
    anchorEntityIds: ["a"],
    maxRelationshipDepth: 1,
  });

  const wake = deriveContinuityWakePriorities(state, spotlight, events(), {
    sinceRevisionExclusive: 3,
    maxRelationshipDepth: 1,
    maxWakeEntities: 10,
  });

  assert.ok(wake.wakeEntityIds.includes("c"));
  assert.ok(wake.wakeEntityIds.includes("d"));
  assert.ok(!wake.wakeEntityIds.includes("e"));
  assert.ok(wake.sleepingEntityIds.includes("e"));
});

test("foreground impact is reported without consuming offscreen wake budget", () => {
  const state = world();
  const spotlight = projectSpotlight(state, {
    maxVisibleEntities: 3,
    anchorEntityIds: ["b"],
    maxRelationshipDepth: 1,
  });

  const wake = deriveContinuityWakePriorities(state, spotlight, events(), {
    sinceRevisionExclusive: 3,
    maxRelationshipDepth: 1,
    maxWakeEntities: 1,
  });

  assert.ok(wake.foregroundImpactEntityIds.includes("c"));
  assert.ok(!wake.wakeEntityIds.includes("c"));
});

test("zero wake budget preserves sleeping offscreen continuity", () => {
  const state = world();
  const spotlight = projectSpotlight(state, {
    maxVisibleEntities: 2,
    anchorEntityIds: ["a"],
    maxRelationshipDepth: 1,
  });

  const wake = deriveContinuityWakePriorities(state, spotlight, events(), {
    sinceRevisionExclusive: 3,
    maxRelationshipDepth: 2,
    maxWakeEntities: 0,
  });

  assert.deepEqual(wake.wakeEntityIds, []);
  assert.deepEqual([...wake.sleepingEntityIds].sort(), [...spotlight.offscreenEntityIds].sort());
  assert.equal(Object.keys(state.entities).length, 5);
  assert.equal(state.revision, 4);
});

test("non-canonical provenance events do not wake entities", () => {
  const state = world();
  const spotlight = projectSpotlight(state, {
    maxVisibleEntities: 2,
    anchorEntityIds: ["a"],
  });

  const provenanceOnly: MediaForgeEvent[] = [
    {
      type: "transition.proposed",
      worldId: "world:wake",
      proposalId: "p:future",
      at: "2026-09-20T00:05:00Z",
    },
  ];

  const wake = deriveContinuityWakePriorities(state, spotlight, provenanceOnly, {
    sinceRevisionExclusive: 3,
    maxWakeEntities: 5,
  });

  assert.deepEqual(wake.wakeEntityIds, []);
});
