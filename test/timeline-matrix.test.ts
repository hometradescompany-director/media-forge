import assert from "node:assert/strict";
import test from "node:test";

import { RealityGraph } from "../src/reality-graph.js";
import {
  appendBranchEvent,
  createRealityBranch,
  type RealityBranch,
} from "../src/runtime/branches.js";
import { compareRealityBranches } from "../src/runtime/timeline-matrix.js";

function parentWorld(): RealityGraph {
  const graph = new RealityGraph();

  graph.append({
    id: "event:character",
    worldId: "world:six",
    occurredAt: "2026-09-20T00:00:00Z",
    recordedAt: "2026-09-20T00:00:00Z",
    provenance: { sourceType: "human", sourceId: "test" },
    mutation: {
      type: "upsert_node",
      node: {
        id: "character:anchor",
        kind: "character",
        name: "Anchor",
        status: "canonical",
        attributes: { state: "origin" },
        version: 1,
      },
    },
  });

  return graph;
}

test("six timelines share history without six copies of the world", () => {
  const parent = parentWorld();
  const branches: RealityBranch[] = [];

  for (let index = 1; index <= 6; index += 1) {
    let branch = createRealityBranch(
      parent,
      "timeline:" + index,
      "world:six"
    );

    branch = appendBranchEvent(branch, {
      id: "event:timeline:" + index,
      worldId: "world:six",
      occurredAt: "2026-09-20T00:0" + index + ":00Z",
      recordedAt: "2026-09-20T00:0" + index + ":00Z",
      provenance: { sourceType: "human", sourceId: "test" },
      mutation: index <= 2
        ? {
            type: "upsert_node",
            node: {
              id: "character:anchor",
              kind: "character",
              name: "Anchor",
              status: "candidate",
              attributes: { state: "timeline-" + index },
              version: 2,
            },
          }
        : {
            type: "upsert_node",
            node: {
              id: "scene:" + index,
              kind: "scene",
              name: "Timeline " + index,
              status: "candidate",
              attributes: {},
              version: 1,
            },
          },
    });

    branches.push(branch);
  }

  const matrix = compareRealityBranches(parent, branches);

  assert.equal(matrix.branchIds.length, 6);
  assert.equal(matrix.sharedBaseEventCount, 1);
  assert.equal(parent.events().length, 1);
  assert.deepEqual(matrix.collisions, [{
    target: "node:character:anchor",
    branches: [
      { branchId: "timeline:1", eventIds: ["event:timeline:1"] },
      { branchId: "timeline:2", eventIds: ["event:timeline:2"] },
    ],
  }]);
  assert.equal(
    matrix.timelines.every(timeline =>
      timeline.reconciliationStatus === "clean"
    ),
    true
  );
});

test("branches from different ancestry cannot masquerade as one experiment", () => {
  const parent = parentWorld();
  const first = createRealityBranch(parent, "timeline:1", "world:six");

  parent.append({
    id: "event:later",
    worldId: "world:six",
    occurredAt: "2026-09-20T00:07:00Z",
    recordedAt: "2026-09-20T00:07:00Z",
    provenance: { sourceType: "human", sourceId: "test" },
    mutation: {
      type: "upsert_node",
      node: {
        id: "scene:later",
        kind: "scene",
        name: "Later",
        status: "canonical",
        attributes: {},
        version: 1,
      },
    },
  });

  const second = createRealityBranch(parent, "timeline:2", "world:six");

  assert.throws(
    () => compareRealityBranches(parent, [first, second]),
    /share exact ancestry/
  );
});
