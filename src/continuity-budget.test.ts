import assert from "node:assert/strict";
import test from "node:test";

import type { WorldState } from "./contracts.js";
import { planContinuityWork } from "./world-weaver/continuity-budget.js";
import { projectSpotlight } from "./world-weaver/spotlight.js";

function world(): WorldState {
  return {
    worldId: "world:ensemble",
    revision: 7,
    entities: {
      a: { id: "a", worldId: "world:ensemble", kind: "character", name: "A", attributes: {} },
      b: { id: "b", worldId: "world:ensemble", kind: "character", name: "B", attributes: {} },
      c: { id: "c", worldId: "world:ensemble", kind: "character", name: "C", attributes: {} },
      d: { id: "d", worldId: "world:ensemble", kind: "character", name: "D", attributes: {} },
      e: { id: "e", worldId: "world:ensemble", kind: "character", name: "E", attributes: {} },
    },
    relationships: {
      ab: {
        id: "ab",
        worldId: "world:ensemble",
        fromEntityId: "a",
        toEntityId: "b",
        type: "knows",
        attributes: {},
      },
      bc: {
        id: "bc",
        worldId: "world:ensemble",
        fromEntityId: "b",
        toEntityId: "c",
        type: "knows",
        attributes: {},
      },
      cd: {
        id: "cd",
        worldId: "world:ensemble",
        fromEntityId: "c",
        toEntityId: "d",
        type: "knows",
        attributes: {},
      },
    },
  };
}

test("finite compute keeps every entity in exactly one attention tier", () => {
  const state = world();
  const spotlight = projectSpotlight(state, {
    maxVisibleEntities: 2,
    anchorEntityIds: ["a"],
    maxRelationshipDepth: 1,
  });

  const plan = planContinuityWork(state, spotlight, {
    maxBackgroundEntities: 1,
  });

  assert.equal(plan.foregroundEntityIds.length, 2);
  assert.equal(plan.backgroundWork.length, 1);
  assert.equal(plan.deferredEntityIds.length, 2);

  const partition = [
    ...plan.foregroundEntityIds,
    ...plan.backgroundWork.map((item) => item.entityId),
    ...plan.deferredEntityIds,
  ];

  assert.deepEqual([...partition].sort(), Object.keys(state.entities).sort());
  assert.equal(new Set(partition).size, 5);
  assert.equal(state.revision, 7);
  assert.equal(Object.keys(state.entities).length, 5);
});

test("explicit offscreen priority wins the bounded background slot", () => {
  const state = world();
  const spotlight = projectSpotlight(state, {
    maxVisibleEntities: 2,
    anchorEntityIds: ["a"],
    maxRelationshipDepth: 1,
  });

  const plan = planContinuityWork(state, spotlight, {
    maxBackgroundEntities: 1,
    priorityEntityIds: ["e"],
  });

  assert.deepEqual(plan.backgroundWork, [
    {
      entityId: "e",
      reason: "explicit-priority",
    },
  ]);
  assert.ok(plan.deferredEntityIds.includes("c"));
  assert.ok(plan.deferredEntityIds.includes("d"));
});

test("zero background budget defers work without deleting continuity", () => {
  const state = world();
  const spotlight = projectSpotlight(state, {
    maxVisibleEntities: 2,
    anchorEntityIds: ["a"],
    maxRelationshipDepth: 1,
  });

  const plan = planContinuityWork(state, spotlight, {
    maxBackgroundEntities: 0,
  });

  assert.deepEqual(plan.backgroundWork, []);
  assert.equal(plan.deferredEntityIds.length, 3);
  assert.equal(plan.totalEntityCount, 5);
  assert.equal(Object.keys(state.entities).length, 5);
});

test("stale spotlight cannot schedule against newer canon", () => {
  const state = world();
  const spotlight = projectSpotlight(state, {
    maxVisibleEntities: 2,
    anchorEntityIds: ["a"],
  });

  const newer: WorldState = { ...state, revision: 8 };

  assert.throws(
    () =>
      planContinuityWork(newer, spotlight, {
        maxBackgroundEntities: 1,
      }),
    /does not match world revision/
  );
});
