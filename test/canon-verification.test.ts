import assert from "node:assert/strict";
import test from "node:test";

import type { RealityEvent } from "../src/contracts.js";
import { RealityGraph } from "../src/reality-graph.js";
import { evaluateRealityProposal } from "../src/runtime/evaluation.js";
import { commitRealityEvaluation } from "../src/runtime/canon-commit.js";
import { verifyRealityCanonCommitReceipt } from "../src/runtime/canon-verification.js";

const worldEvent: RealityEvent = {
  id: "event:world",
  worldId: "world:demo",
  occurredAt: "2026-09-21T00:00:00Z",
  recordedAt: "2026-09-21T00:00:00Z",
  provenance: { sourceType: "human", sourceId: "seed" },
  mutation: {
    type: "upsert_node",
    node: {
      id: "world:demo",
      kind: "world",
      name: "Demo",
      status: "canonical",
      attributes: {},
      version: 1,
    },
  },
};

function committedFixture() {
  const graph = new RealityGraph();
  graph.append(worldEvent);
  const proposal: RealityEvent = {
    id: "event:proposal",
    worldId: "world:demo",
    occurredAt: "2026-09-21T00:01:00Z",
    recordedAt: "2026-09-21T00:01:00Z",
    provenance: { sourceType: "human", sourceId: "author" },
    mutation: {
      type: "upsert_node",
      node: {
        id: "scene:1",
        kind: "scene",
        name: "Candidate",
        status: "candidate",
        attributes: {},
        version: 1,
      },
    },
  };
  const evaluation = evaluateRealityProposal(graph, proposal, []);
  const receipt = commitRealityEvaluation(
    graph,
    proposal,
    evaluation,
    "human:editor",
    "2026-09-21T00:02:00Z"
  );
  return { graph, receipt };
}

test("valid receipt resolves against the committed event field", () => {
  const { graph, receipt } = committedFixture();
  const verification = verifyRealityCanonCommitReceipt(graph, receipt);

  assert.equal(verification.valid, true);
  assert.deepEqual(verification.findings, []);
});

test("verification reports missing receipt events", () => {
  const { receipt } = committedFixture();
  const empty = new RealityGraph();
  empty.append(worldEvent);

  const verification = verifyRealityCanonCommitReceipt(empty, receipt);

  assert.equal(verification.valid, false);
  assert.equal(
    verification.findings.some(finding => finding.code === "missing_event"),
    true
  );
});

test("verification rejects internally inconsistent event counts", () => {
  const { graph, receipt } = committedFixture();

  const verification = verifyRealityCanonCommitReceipt(graph, {
    ...receipt,
    parentEventCountAfter: receipt.parentEventCountAfter + 1,
  });

  assert.equal(verification.valid, false);
  assert.equal(
    verification.findings.some(finding => finding.code === "frontier_mismatch"),
    true
  );
});
