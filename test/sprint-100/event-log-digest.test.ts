import assert from "node:assert/strict";
import test from "node:test";
import type { RealityEvent } from "../src/contracts.js";
import { RealityGraph } from "../src/reality-graph.js";
import { projectEventLogDigest } from "../src/runtime/sprint-100/event-log-digest.js";

const seed: RealityEvent = {
  id: "event:world",
  worldId: "world:sprint",
  occurredAt: "2026-09-21T00:00:00Z",
  recordedAt: "2026-09-21T00:00:01Z",
  provenance: { sourceType: "human", sourceId: "fixture", actorId: "human:test" },
  mutation: {
    type: "upsert_node",
    node: {
      id: "world:sprint",
      kind: "world",
      name: "Sprint World",
      status: "canonical",
      attributes: { fixture: true },
      version: 1,
    },
  },
};

function fixture(): RealityGraph {
  const g = new RealityGraph();
  g.append(seed);
  return g;
}

test("Event-log digest is deterministic", () => {
  const g = fixture();
  assert.deepEqual(projectEventLogDigest(g), projectEventLogDigest(g));
});

test("Event-log digest is empty-safe", () => {
  const result = projectEventLogDigest(new RealityGraph());
  assert.equal(typeof result, "object");
});

test("Event-log digest is read-only", () => {
  const g = fixture();
  const before = g.snapshot();
  projectEventLogDigest(g);
  assert.deepEqual(g.snapshot(), before);
});



