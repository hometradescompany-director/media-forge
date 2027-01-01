import assert from "node:assert/strict";
import test from "node:test";

import { RealityGraph } from "../src/reality-graph.js";
import {
  appendBranchEvent,
  createRealityBranch,
} from "../src/runtime/branches.js";
import { planBranchReconciliation } from "../src/runtime/branch-reconciliation.js";
import { promoteRealityBranch } from "../src/runtime/branch-promotion.js";

function seed(): RealityGraph {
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

test("clean branch promotion requires explicit human authority", () => {
  const parent = seed();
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

  const plan = planBranchReconciliation(parent, branch);

  assert.throws(
    () =>
      promoteRealityBranch(
        parent,
        branch,
        plan,
        "",
        "2026-09-20T00:02:00Z"
      ),
    /human committer/
  );

  const result = promoteRealityBranch(
    parent,
    branch,
    plan,
    "author:fixture-operator",
    "2026-09-20T00:02:00Z"
  );

  assert.equal(parent.node("character:a")?.status, "canonical");
  assert.equal(parent.node("character:a")?.attributes.mood, "focused");
  assert.equal(result.sourceBranchEventIds[0], "event:branch:a");

  const promotion = parent.events().at(-1);
  assert.equal(promotion?.provenance.sourceId, "event:branch:a");
  assert.equal(promotion?.provenance.actorId, "author:fixture-operator");
});

test("parent movement after planning invalidates promotion", () => {
  const parent = seed();
  let branch = createRealityBranch(parent, "branch:one", "world:demo");

  branch = appendBranchEvent(branch, {
    id: "event:branch:new",
    worldId: "world:demo",
    occurredAt: "2026-09-20T00:01:00Z",
    recordedAt: "2026-09-20T00:01:00Z",
    provenance: { sourceType: "human", sourceId: "author:test" },
    mutation: {
      type: "upsert_node",
      node: {
        id: "location:new",
        kind: "location",
        name: "New",
        status: "candidate",
        attributes: {},
        version: 1,
      },
    },
  });

  const plan = planBranchReconciliation(parent, branch);

  parent.append({
    id: "event:parent:moved",
    worldId: "world:demo",
    occurredAt: "2026-09-20T00:02:00Z",
    recordedAt: "2026-09-20T00:02:00Z",
    provenance: { sourceType: "human", sourceId: "editor:test" },
    mutation: {
      type: "upsert_node",
      node: {
        id: "location:other",
        kind: "location",
        name: "Other",
        status: "canonical",
        attributes: {},
        version: 1,
      },
    },
  });

  assert.throws(
    () =>
      promoteRealityBranch(
        parent,
        branch,
        plan,
        "author:fixture-operator",
        "2026-09-20T00:03:00Z"
      ),
    /Parent moved/
  );
});
