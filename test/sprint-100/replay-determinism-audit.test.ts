import assert from "node:assert/strict";
import test from "node:test";
import type { RealityEvent } from "../src/contracts.js";
import { RealityGraph } from "../src/reality-graph.js";
import { projectReplayDeterminismAudit } from "../src/runtime/sprint-100/replay-determinism-audit.js";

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

test("Replay determinism audit is deterministic", () => {
  const g = fixture();
  assert.deepEqual(projectReplayDeterminismAudit(g), projectReplayDeterminismAudit(g));
});

test("Replay determinism audit is empty-safe", () => {
  const result = projectReplayDeterminismAudit(new RealityGraph());
  assert.equal(typeof result, "object");
});

test("Replay determinism audit is read-only", () => {
  const g = fixture();
  const before = g.snapshot();
  projectReplayDeterminismAudit(g);
  assert.deepEqual(g.snapshot(), before);
});

test("Replay determinism audit confirms replay equivalence for a valid fixture",()=>{const r=projectReplayDeterminismAudit(g);assert.equal(r.deterministic,true);assert.equal(r.sourceDigest,r.replayDigest);});

