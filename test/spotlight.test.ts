import assert from "node:assert/strict";
import test from "node:test";

import type { RealityEvent } from "../src/contracts.js";
import { RealityGraph } from "../src/reality-graph.js";
import { projectSpotlight } from "../src/runtime/spotlight.js";

function addNode(graph: RealityGraph, id: string): void {
  graph.append({
    id: "event:" + id,
    worldId: "world:demo",
    occurredAt: "2026-09-20T00:00:00Z",
    recordedAt: "2026-09-20T00:00:00Z",
    provenance: { sourceType: "human", sourceId: "test" },
    mutation: {
      type: "upsert_node",
      node: {
        id,
        kind: id.startsWith("character") ? "character" : "location",
        name: id,
        status: "canonical",
        attributes: {},
        version: 1,
      },
    },
  } satisfies RealityEvent);
}

test("finite spotlight does not shrink the persistent world", () => {
  const graph = new RealityGraph();
  for (let index = 1; index <= 9; index += 1) {
    addNode(graph, "character:" + index);
  }

  const projection = projectSpotlight(graph, {
    maxVisibleNodes: 7,
    anchorNodeIds: ["character:1"],
  });

  assert.equal(projection.visibleNodeIds.length, 7);
  assert.equal(projection.offscreenNodeIds.length, 2);
  assert.equal(graph.snapshot().nodes.length, 9);
});

test("rejects required cast larger than the visible budget", () => {
  const graph = new RealityGraph();
  addNode(graph, "character:1");
  addNode(graph, "character:2");

  assert.throws(
    () => projectSpotlight(graph, {
      maxVisibleNodes: 1,
      anchorNodeIds: ["character:1"],
      requiredNodeIds: ["character:2"],
    }),
    /capacity/
  );
});
