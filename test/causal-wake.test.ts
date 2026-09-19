import assert from "node:assert/strict";
import test from "node:test";

import { RealityGraph } from "../src/reality-graph.js";
import { deriveCausalWake } from "../src/runtime/causal-wake.js";
import { projectSpotlight } from "../src/runtime/spotlight.js";

function addNode(graph: RealityGraph, id: string): void {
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

test("new canon wakes touched offscreen reality and bounded neighbours", () => {
  const graph = new RealityGraph();
  addNode(graph, "character:a");
  addNode(graph, "character:b");
  addNode(graph, "character:c");

  graph.append({
    id: "event:edge:ab",
    worldId: "world:demo",
    occurredAt: "2026-09-20T00:01:00Z",
    recordedAt: "2026-09-20T00:01:00Z",
    provenance: { sourceType: "human", sourceId: "test" },
    mutation: {
      type: "upsert_edge",
      edge: {
        id: "edge:ab",
        kind: "depends_on",
        from: "character:a",
        to: "character:b",
        status: "canonical",
      },
    },
  });

  const spotlight = projectSpotlight(graph, {
    maxVisibleNodes: 1,
    anchorNodeIds: ["character:a"],
    maxRelationshipDepth: 0,
  });

  const beforeChangeIndex = graph.events().length - 1;

  graph.append({
    id: "event:change:b",
    worldId: "world:demo",
    occurredAt: "2026-09-20T00:02:00Z",
    recordedAt: "2026-09-20T00:02:00Z",
    provenance: { sourceType: "human", sourceId: "test" },
    mutation: {
      type: "upsert_node",
      node: {
        id: "character:b",
        kind: "character",
        name: "B changed",
        status: "canonical",
        attributes: {},
        version: 2,
      },
    },
  });

  const freshSpotlight = projectSpotlight(graph, {
    maxVisibleNodes: 1,
    anchorNodeIds: ["character:a"],
    maxRelationshipDepth: 0,
  });

  const wake = deriveCausalWake(graph, freshSpotlight, {
    sinceEventIndexExclusive: beforeChangeIndex,
    maxRelationshipDepth: 1,
    maxWakeNodes: 2,
  });

  assert.equal(wake.wakeItems[0]?.nodeId, "character:b");
  assert.equal(wake.wakeItems[0]?.reason, "direct-reality-event");
  assert.deepEqual(wake.wakeItems[0]?.sourceEventIds, ["event:change:b"]);
});

test("zero wake budget leaves offscreen reality sleeping", () => {
  const graph = new RealityGraph();
  addNode(graph, "character:a");
  addNode(graph, "character:b");

  const spotlight = projectSpotlight(graph, {
    maxVisibleNodes: 1,
    anchorNodeIds: ["character:a"],
  });

  const wake = deriveCausalWake(graph, spotlight, {
    sinceEventIndexExclusive: graph.events().length - 1,
    maxWakeNodes: 0,
  });

  assert.deepEqual(wake.wakeNodeIds, []);
  assert.deepEqual(wake.sleepingNodeIds, ["character:b"]);
});
