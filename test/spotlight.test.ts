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

function connect(graph: RealityGraph, from: string, to: string): void {
  graph.append({
    id: "event:edge:" + from + ":" + to,
    worldId: "world:demo",
    occurredAt: "2026-09-20T00:00:00Z",
    recordedAt: "2026-09-20T00:00:00Z",
    provenance: { sourceType: "human", sourceId: "test" },
    mutation: {
      type: "upsert_edge",
      edge: {
        id: "edge:" + from + ":" + to,
        kind: "appears_in",
        from,
        to,
        status: "canonical",
      },
    },
  });
}

test("finite spotlight fills from connected context without shrinking the world", () => {
  const graph = new RealityGraph();
  for (let index = 1; index <= 9; index += 1) {
    addNode(graph, "character:" + index);
  }

  for (let index = 2; index <= 7; index += 1) {
    connect(graph, "character:1", "character:" + index);
  }

  const projection = projectSpotlight(graph, {
    maxVisibleNodes: 7,
    anchorNodeIds: ["character:1"],
  });

  assert.equal(projection.visibleNodeIds.length, 7);
  assert.equal(projection.offscreenNodeIds.length, 2);
  assert.equal(graph.snapshot().nodes.length, 9);
});

test("disconnected reality is not dragged into frame merely to fill capacity", () => {
  const graph = new RealityGraph();
  addNode(graph, "character:1");
  addNode(graph, "character:2");

  const projection = projectSpotlight(graph, {
    maxVisibleNodes: 2,
    anchorNodeIds: ["character:1"],
  });

  assert.deepEqual(projection.visibleNodeIds, ["character:1"]);
  assert.deepEqual(projection.offscreenNodeIds, ["character:2"]);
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
