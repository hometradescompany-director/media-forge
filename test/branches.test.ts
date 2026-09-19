import assert from "node:assert/strict";
import test from "node:test";

import { RealityGraph } from "../src/reality-graph.js";
import {
  appendBranchEvent,
  createRealityBranch,
  isBranchStale,
  materializeBranch,
} from "../src/runtime/branches.js";

function seed(): RealityGraph {
  const graph = new RealityGraph();

  graph.append({
    id: "event:world",
    worldId: "world:demo",
    occurredAt: "2026-09-20T00:00:00Z",
    recordedAt: "2026-09-20T00:00:00Z",
    provenance: { sourceType: "human", sourceId: "test" },
    mutation: {
      type: "upsert_node",
      node: {
        id: "world:demo",
        kind: "world",
        name: "Demo",
        status: "canonical",
        attributes: {},
        version: 1,
      },
    },
  });

  return graph;
}

test("branch stores only divergent events and leaves parent untouched", () => {
  const parent = seed();
  let branch = createRealityBranch(parent, "branch:left", "world:demo");

  branch = appendBranchEvent(branch, {
    id: "event:left:character",
    worldId: "world:demo",
    occurredAt: "2026-09-20T00:01:00Z",
    recordedAt: "2026-09-20T00:01:00Z",
    provenance: { sourceType: "human", sourceId: "author:test" },
    mutation: {
      type: "upsert_node",
      node: {
        id: "character:left",
        kind: "character",
        name: "Left Timeline",
        status: "candidate",
        attributes: {},
        version: 1,
      },
    },
  });

  const alternate = materializeBranch(parent, branch);

  assert.equal(parent.node("character:left"), undefined);
  assert.equal(alternate.node("character:left")?.status, "candidate");
  assert.equal(branch.events.length, 1);
  assert.equal(branch.baseEventIds.length, 1);
});

test("parent movement marks a branch stale without rewriting its history", () => {
  const parent = seed();
  const branch = createRealityBranch(parent, "branch:left", "world:demo");

  parent.append({
    id: "event:parent:moved",
    worldId: "world:demo",
    occurredAt: "2026-09-20T00:02:00Z",
    recordedAt: "2026-09-20T00:02:00Z",
    provenance: { sourceType: "human", sourceId: "test" },
    mutation: {
      type: "upsert_node",
      node: {
        id: "character:parent",
        kind: "character",
        name: "Parent moved",
        status: "canonical",
        attributes: {},
        version: 1,
      },
    },
  });

  assert.equal(isBranchStale(parent, branch), true);
  assert.equal(materializeBranch(parent, branch).node("character:parent"), undefined);
});
