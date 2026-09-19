import assert from "node:assert/strict";
import test from "node:test";

import { RealityGraph } from "../src/reality-graph.js";
import { planAttentionCycle } from "../src/runtime/attention-cycle.js";

function node(graph: RealityGraph, id: string): void {
  graph.append({
    id: "event:add:" + id,
    worldId: "world:demo",
    occurredAt: "2026-09-20T00:00:00Z",
    recordedAt: "2026-09-20T00:00:00Z",
    provenance: { sourceType: "human", sourceId: "test" },
    mutation: {
      type: "upsert_node",
      node: {
        id,
        kind: "character",
        name: id,
        status: "canonical",
        attributes: {},
        version: 1,
      },
    },
  });
}

test("causal wake feeds scarce background attention before ordinary overflow", () => {
  const graph = new RealityGraph();
  node(graph, "character:a");
  node(graph, "character:b");
  node(graph, "character:c");

  const beforeChange = graph.events().length - 1;

  graph.append({
    id: "event:change:c",
    worldId: "world:demo",
    occurredAt: "2026-09-20T00:01:00Z",
    recordedAt: "2026-09-20T00:01:00Z",
    provenance: { sourceType: "human", sourceId: "test" },
    mutation: {
      type: "upsert_node",
      node: {
        id: "character:c",
        kind: "character",
        name: "character:c changed",
        status: "canonical",
        attributes: {},
        version: 2,
      },
    },
  });

  const cycle = planAttentionCycle(graph, {
    spotlight: {
      maxVisibleNodes: 1,
      anchorNodeIds: ["character:a"],
      maxRelationshipDepth: 0,
    },
    wake: {
      sinceEventIndexExclusive: beforeChange,
      maxRelationshipDepth: 0,
      maxWakeNodes: 1,
    },
    continuity: {
      maxBackgroundNodes: 1,
    },
  });

  assert.deepEqual(cycle.wake.wakeNodeIds, ["character:c"]);
  assert.equal(cycle.continuity.backgroundWork[0]?.nodeId, "character:c");
  assert.equal(
    cycle.continuity.backgroundWork[0]?.reason,
    "explicit-priority"
  );
});

test("attention planning never mutates the graph", () => {
  const graph = new RealityGraph();
  node(graph, "character:a");
  node(graph, "character:b");

  const eventCount = graph.events().length;

  planAttentionCycle(graph, {
    spotlight: {
      maxVisibleNodes: 1,
      anchorNodeIds: ["character:a"],
    },
    wake: {
      sinceEventIndexExclusive: eventCount - 1,
      maxWakeNodes: 0,
    },
    continuity: {
      maxBackgroundNodes: 0,
    },
  });

  assert.equal(graph.events().length, eventCount);
});
