import assert from "node:assert/strict";
import test from "node:test";
import type { RealityEvent } from "../src/contracts.js";
import { RealityGraph } from "../src/reality-graph.js";
import { projectRecoveryCheckpoint } from "../src/runtime/sprint-100/recovery-checkpoint.js";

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

test("Recovery checkpoint receipt is deterministic", () => {
  const g = fixture();
  assert.deepEqual(projectRecoveryCheckpoint(g,"checkpoint:test"), projectRecoveryCheckpoint(g,"checkpoint:test"));
});

test("Recovery checkpoint receipt is empty-safe", () => {
  const result = projectRecoveryCheckpoint(new RealityGraph(),"checkpoint:empty");
  assert.equal(typeof result, "object");
});

test("Recovery checkpoint receipt is read-only", () => {
  const g = fixture();
  const before = g.snapshot();
  projectRecoveryCheckpoint(g,"checkpoint:test");
  assert.deepEqual(g.snapshot(), before);
});


test("Recovery checkpoint receipt requires checkpoint identity",()=>{assert.throws(()=>projectRecoveryCheckpoint(fixture(),"   "),/requires identity/);});
