import assert from "node:assert/strict";
import test from "node:test";

import { RealityGraph } from "../src/reality-graph.js";
import { queryContradictions } from "../src/runtime/contradictions.js";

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

function addEdge(
  graph: RealityGraph,
  id: string,
  kind: "contradicts" | "resolves",
  from: string,
  to: string,
  attributes?: Record<string, unknown>
): void {
  graph.append({
    id: "event:" + id,
    worldId: "world:demo",
    occurredAt: "2026-09-20T00:01:00Z",
    recordedAt: "2026-09-20T00:01:00Z",
    provenance: { sourceType: "human", sourceId: "test" },
    mutation: {
      type: "upsert_edge",
      edge: {
        id,
        kind,
        from,
        to,
        status: "canonical",
        ...(attributes ? { attributes } : {}),
      },
    },
  });
}

test("only an explicit contradiction-edge reference resolves a contradiction", () => {
  const graph = new RealityGraph();
  ["node:a", "node:b", "node:c"].forEach(id => addNode(graph, id));

  addEdge(graph, "edge:contradiction:1", "contradicts", "node:a", "node:b");
  addEdge(graph, "edge:contradiction:2", "contradicts", "node:a", "node:c");

  addEdge(
    graph,
    "edge:resolution:1",
    "resolves",
    "node:c",
    "node:a",
    { contradictionEdgeId: "edge:contradiction:1" }
  );

  // Same endpoints are not enough. No explicit reference means no resolution.
  addEdge(
    graph,
    "edge:resolution:unattached",
    "resolves",
    "node:a",
    "node:c"
  );

  const report = queryContradictions(graph, "node:a");

  assert.deepEqual(report.findings, [
    {
      contradictionEdgeId: "edge:contradiction:1",
      fromNodeId: "node:a",
      toNodeId: "node:b",
      resolutionState: "resolved",
      resolutionEdgeIds: ["edge:resolution:1"],
    },
    {
      contradictionEdgeId: "edge:contradiction:2",
      fromNodeId: "node:a",
      toNodeId: "node:c",
      resolutionState: "unresolved",
      resolutionEdgeIds: [],
    },
  ]);

  assert.deepEqual(
    report.unattachedResolutionEdgeIds,
    ["edge:resolution:unattached"]
  );
});

test("query refuses to invent a node that is not in active topology", () => {
  const graph = new RealityGraph();
  addNode(graph, "node:a");

  assert.throws(
    () => queryContradictions(graph, "node:missing"),
    /Unknown contradiction query node/
  );
});
