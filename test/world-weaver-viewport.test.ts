import assert from "node:assert/strict";
import test from "node:test";

import { RealityGraph } from "../src/reality-graph.js";
import { projectSpotlight } from "../src/runtime/spotlight.js";
import { projectWorldWeaverViewport } from "../src/world-weaver/viewport.js";

function addNode(graph: RealityGraph, id: string): void {
  graph.append({
    id: "event:add:" + id,
    worldId: "world:view",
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
        attributes: { weight: id },
        version: 1,
      },
    },
  });
}

test("viewport contains only the bounded visible graph slice", () => {
  const graph = new RealityGraph();
  addNode(graph, "node:a");
  addNode(graph, "node:b");
  addNode(graph, "node:c");

  graph.append({
    id: "event:edge:ab",
    worldId: "world:view",
    occurredAt: "2026-09-20T00:01:00Z",
    recordedAt: "2026-09-20T00:01:00Z",
    provenance: { sourceType: "human", sourceId: "test" },
    mutation: {
      type: "upsert_edge",
      edge: {
        id: "edge:ab",
        kind: "appears_in",
        from: "node:a",
        to: "node:b",
        status: "canonical",
      },
    },
  });

  const spotlight = projectSpotlight(graph, {
    maxVisibleNodes: 2,
    anchorNodeIds: ["node:a"],
  });

  const viewport = projectWorldWeaverViewport(graph, spotlight);

  assert.deepEqual(
    viewport.visibleNodes.map(node => node.id),
    ["node:a", "node:b"]
  );
  assert.deepEqual(
    viewport.visibleEdges.map(edge => edge.id),
    ["edge:ab"]
  );
  assert.equal(viewport.hiddenNodeCount, 1);
});

test("viewport carries unresolved contradiction pressure without resolving it", () => {
  const graph = new RealityGraph();
  addNode(graph, "node:a");
  addNode(graph, "node:b");

  graph.append({
    id: "event:contradiction",
    worldId: "world:view",
    occurredAt: "2026-09-20T00:01:00Z",
    recordedAt: "2026-09-20T00:01:00Z",
    provenance: { sourceType: "human", sourceId: "test" },
    mutation: {
      type: "upsert_edge",
      edge: {
        id: "edge:contradiction",
        kind: "contradicts",
        from: "node:a",
        to: "node:b",
        status: "canonical",
      },
    },
  });

  const spotlight = projectSpotlight(graph, {
    maxVisibleNodes: 2,
    anchorNodeIds: ["node:a"],
  });

  const viewport = projectWorldWeaverViewport(graph, spotlight);

  assert.equal(
    viewport.visibleNodes.find(node => node.id === "node:a")
      ?.unresolvedContradictionCount,
    1
  );
  assert.equal(
    viewport.visibleNodes.find(node => node.id === "node:b")
      ?.unresolvedContradictionCount,
    1
  );
});
