import assert from "node:assert/strict";
import test from "node:test";

import { RealityGraph } from "../src/reality-graph.js";
import {
  appendBranchEvent,
  createRealityBranch,
} from "../src/runtime/branches.js";
import { planBranchReconciliation } from "../src/runtime/branch-reconciliation.js";

function seedCharacter(): RealityGraph {
  const graph = new RealityGraph();

  graph.append({
    id: "event:seed",
    worldId: "world:demo",
    occurredAt: "2026-09-20T00:00:00Z",
    recordedAt: "2026-09-20T00:00:00Z",
    provenance: { sourceType: "human", sourceId: "test" },
    mutation: {
      type: "upsert_node",
      node: {
        id: "character:a",
        kind: "character",
        name: "A",
        status: "canonical",
        attributes: { mood: "calm" },
        version: 1,
      },
    },
  });

  return graph;
}

test("unrelated parent movement makes branch stale but still clean", () => {
  const parent = seedCharacter();
  let branch = createRealityBranch(parent, "branch:one", "world:demo");

  branch = appendBranchEvent(branch, {
    id: "event:branch:a",
    worldId: "world:demo",
    occurredAt: "2026-09-20T00:01:00Z",
    recordedAt: "2026-09-20T00:01:00Z",
    provenance: { sourceType: "human", sourceId: "author:test" },
    mutation: {
      type: "upsert_node",
      node: {
        id: "character:a",
        kind: "character",
        name: "A",
        status: "candidate",
        attributes: { mood: "focused" },
        version: 2,
      },
    },
  });

  parent.append({
    id: "event:parent:location",
    worldId: "world:demo",
    occurredAt: "2026-09-20T00:02:00Z",
    recordedAt: "2026-09-20T00:02:00Z",
    provenance: { sourceType: "human", sourceId: "test" },
    mutation: {
      type: "upsert_node",
      node: {
        id: "location:x",
        kind: "location",
        name: "X",
        status: "canonical",
        attributes: {},
        version: 1,
      },
    },
  });

  const plan = planBranchReconciliation(parent, branch);

  assert.equal(plan.stale, true);
  assert.equal(plan.status, "clean");
  assert.deepEqual(plan.cleanBranchEventIds, ["event:branch:a"]);
  assert.deepEqual(plan.unrelatedParentEventIds, ["event:parent:location"]);
});

test("same-target parent movement becomes an explicit conflict", () => {
  const parent = seedCharacter();
  let branch = createRealityBranch(parent, "branch:two", "world:demo");

  branch = appendBranchEvent(branch, {
    id: "event:branch:a",
    worldId: "world:demo",
    occurredAt: "2026-09-20T00:01:00Z",
    recordedAt: "2026-09-20T00:01:00Z",
    provenance: { sourceType: "human", sourceId: "author:test" },
    mutation: {
      type: "upsert_node",
      node: {
        id: "character:a",
        kind: "character",
        name: "A",
        status: "candidate",
        attributes: { mood: "focused" },
        version: 2,
      },
    },
  });

  parent.append({
    id: "event:parent:a",
    worldId: "world:demo",
    occurredAt: "2026-09-20T00:02:00Z",
    recordedAt: "2026-09-20T00:02:00Z",
    provenance: { sourceType: "human", sourceId: "editor:test" },
    mutation: {
      type: "upsert_node",
      node: {
        id: "character:a",
        kind: "character",
        name: "A",
        status: "canonical",
        attributes: { mood: "angry" },
        version: 2,
      },
    },
  });

  const plan = planBranchReconciliation(parent, branch);

  assert.equal(plan.status, "conflicted");
  assert.deepEqual(plan.conflicts, [{
    target: "node:character:a",
    branchEventId: "event:branch:a",
    parentEventIds: ["event:parent:a"],
  }]);
});
