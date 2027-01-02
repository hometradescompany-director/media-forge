import assert from "node:assert/strict";
import test from "node:test";
import type { RealityEvent } from "../src/contracts.js";
import { RealityGraph } from "../src/reality-graph.js";
import { projectSnapshotDigest } from "../src/runtime/sprint-100/snapshot-digest.js";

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

test("Snapshot digest is deterministic", () => {
  const g = fixture();
  assert.deepEqual(projectSnapshotDigest(g), projectSnapshotDigest(g));
});

test("Snapshot digest is empty-safe", () => {
  const result = projectSnapshotDigest(new RealityGraph());
  assert.equal(typeof result, "object");
});

test("Snapshot digest is read-only", () => {
  const g = fixture();
  const before = g.snapshot();
  projectSnapshotDigest(g);
  assert.deepEqual(g.snapshot(), before);
});



