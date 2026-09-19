import assert from "node:assert/strict";
import test from "node:test";
import { RealityGraph } from "../src/reality-graph.js";
import { projectSpotlight } from "../src/runtime/spotlight.js";
import { planContinuityWork } from "../src/runtime/continuity-budget.js";

function add(graph: RealityGraph, id: string): void {
  graph.append({
    id: "event:" + id,
    worldId: "world:demo",
    occurredAt: "2026-09-20T00:00:00Z",
    recordedAt: "2026-09-20T00:00:00Z",
    provenance: { sourceType: "human", sourceId: "test" },
    mutation: {
      type: "upsert_node",
      node: { id, kind: "character", name: id, status: "canonical", attributes: {}, version: 1 },
    },
  });
}

test("finite compute does not delete deferred reality", () => {
  const graph = new RealityGraph();
  ["character:a","character:b","character:c","character:d"].forEach(id => add(graph,id));

  const spotlight = projectSpotlight(graph, {
    maxVisibleNodes: 1,
    anchorNodeIds: ["character:a"],
  });

  const plan = planContinuityWork(graph, spotlight, {
    maxBackgroundNodes: 1,
    priorityNodeIds: ["character:d"],
  });

  assert.deepEqual(plan.backgroundWork.map(item => item.nodeId), ["character:d"]);
  assert.equal(plan.deferredNodeIds.length, 2);
  assert.equal(graph.snapshot().nodes.length, 4);
});

test("zero background budget is valid", () => {
  const graph = new RealityGraph();
  add(graph,"character:a");
  add(graph,"character:b");

  const spotlight = projectSpotlight(graph, {
    maxVisibleNodes: 1,
    anchorNodeIds: ["character:a"],
  });

  const plan = planContinuityWork(graph, spotlight, { maxBackgroundNodes: 0 });
  assert.deepEqual(plan.backgroundWork, []);
  assert.deepEqual(plan.deferredNodeIds, ["character:b"]);
});
