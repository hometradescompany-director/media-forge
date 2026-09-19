import assert from "node:assert/strict";
import test from "node:test";

import { RealityGraph } from "../src/reality-graph.js";
import type { RealityEvent } from "../src/contracts.js";

const event = (id: string, mutation: RealityEvent["mutation"]): RealityEvent => ({
  id,
  worldId: "world:demo",
  occurredAt: "2026-09-20T00:00:00+10:00",
  recordedAt: "2026-09-20T00:00:00+10:00",
  provenance: { sourceType: "human", sourceId: "test" },
  mutation,
});

test("projects append-only node events", () => {
  const graph = new RealityGraph();
  graph.append(event("e1", {
    type: "upsert_node",
    node: {
      id: "world:demo",
      kind: "world",
      name: "Demo",
      status: "canonical",
      attributes: {},
      version: 1,
    },
  }));
  assert.equal(graph.node("world:demo")?.name, "Demo");
  assert.equal(graph.snapshot().eventCount, 1);
});

test("rejects duplicate events", () => {
  const graph = new RealityGraph();
  const e = event("e1", {
    type: "upsert_node",
    node: {
      id: "world:demo",
      kind: "world",
      name: "Demo",
      status: "canonical",
      attributes: {},
      version: 1,
    },
  });
  graph.append(e);
  assert.throws(() => graph.append(e), /Duplicate reality event/);
});

test("rejects non-monotonic node versions", () => {
  const graph = new RealityGraph();
  graph.append(event("e1", {
    type: "upsert_node",
    node: {
      id: "character:a",
      kind: "character",
      name: "A",
      status: "candidate",
      attributes: {},
      version: 2,
    },
  }));
  assert.throws(() => graph.append(event("e2", {
    type: "upsert_node",
    node: {
      id: "character:a",
      kind: "character",
      name: "A old",
      status: "candidate",
      attributes: {},
      version: 1,
    },
  })), /version must increase/);
});

test("edges cannot point at absent reality nodes", () => {
  const graph = new RealityGraph();
  assert.throws(() => graph.append(event("e1", {
    type: "upsert_edge",
    edge: {
      id: "edge:1",
      kind: "causes",
      from: "event:a",
      to: "event:b",
      status: "candidate",
    },
  })), /not present/);
});
