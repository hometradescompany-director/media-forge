import assert from "node:assert/strict";
import test from "node:test";

import type { RealityEvent } from "../src/contracts.js";
import type { HumanReview } from "../src/production/review.js";
import { RealityGraph } from "../src/reality-graph.js";
import {
  evaluateRealityProposal,
  type ConsequenceRule,
} from "../src/runtime/evaluation.js";
import {
  applyRealityCanonCommitPlan,
  commitRealityEvaluation,
  previewRealityCanonCommit,
} from "../src/runtime/canon-commit.js";
import { REVIEWED_REALITY_CANON_COMMIT_POLICY } from "../src/runtime/canon-policy.js";

const worldEvent: RealityEvent = {
  id: "event:world",
  worldId: "world:demo",
  occurredAt: "2026-09-21T00:00:00Z",
  recordedAt: "2026-09-21T00:00:00Z",
  provenance: { sourceType: "human", sourceId: "test" },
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

function proposalEvent(): RealityEvent {
  return {
    id: "event:proposal:scene-1",
    worldId: "world:demo",
    occurredAt: "2026-09-21T00:01:00Z",
    recordedAt: "2026-09-21T00:01:00Z",
    provenance: {
      sourceType: "human",
      sourceId: "author",
      actorId: "author",
    },
    mutation: {
      type: "upsert_node",
      node: {
        id: "scene:1",
        kind: "scene",
        name: "Candidate scene",
        status: "candidate",
        attributes: {},
        version: 1,
      },
    },
  };
}

const derivedLocationRule: ConsequenceRule = {
  id: "rule:location",
  derive: () => [{
    id: "location",
    rationale: "Scene exposes a candidate location.",
    mutation: {
      type: "upsert_node",
      node: {
        id: "location:1",
        kind: "location",
        name: "Candidate location",
        status: "candidate",
        attributes: {},
        version: 1,
      },
    },
  }],
};

function approval(subjectId: string): HumanReview {
  return {
    reviewId: "review:" + subjectId,
    subjectId,
    reviewerId: "human:reviewer",
    decision: "approved",
    decidedAt: "2026-09-21T00:01:30Z",
    rationale: "Reviewed continuity and consequence boundary.",
  };
}

test("preview validates a commit plan without mutating reality", () => {
  const graph = new RealityGraph();
  graph.append(worldEvent);
  const proposal = proposalEvent();
  const evaluation = evaluateRealityProposal(
    graph,
    proposal,
    [derivedLocationRule]
  );

  const before = graph.snapshot();
  const plan = previewRealityCanonCommit(
    graph,
    proposal,
    evaluation,
    "human:editor",
    "2026-09-21T00:02:00Z"
  );

  assert.deepEqual(graph.snapshot(), before);
  assert.equal(plan.events.length, 2);
  assert.equal(plan.receipt.proposalEventId, proposal.id);
  assert.equal(plan.receipt.parentEventCountBefore, 1);
  assert.equal(plan.receipt.parentEventCountAfter, 3);
});

test("commit promotes only the explicit proposal and preserves derived truth status", () => {
  const graph = new RealityGraph();
  graph.append(worldEvent);
  const proposal = proposalEvent();
  const evaluation = evaluateRealityProposal(
    graph,
    proposal,
    [derivedLocationRule]
  );

  const receipt = commitRealityEvaluation(
    graph,
    proposal,
    evaluation,
    "human:editor",
    "2026-09-21T00:02:00Z"
  );

  assert.equal(graph.node("scene:1")?.status, "canonical");
  assert.equal(graph.node("location:1")?.status, "candidate");
  assert.equal(receipt.emittedEventIds.length, 2);
  assert.equal(graph.events().length, 3);
});

test("reviewed mode preserves the approval review identity in the receipt", () => {
  const graph = new RealityGraph();
  graph.append(worldEvent);
  const proposal = proposalEvent();
  const evaluation = evaluateRealityProposal(graph, proposal, []);
  const review = approval(proposal.id);

  const receipt = commitRealityEvaluation(
    graph,
    proposal,
    evaluation,
    "human:editor",
    "2026-09-21T00:02:00Z",
    {
      policy: REVIEWED_REALITY_CANON_COMMIT_POLICY,
      reviews: [review],
    }
  );

  assert.equal(receipt.approvalReviewId, review.reviewId);
});

test("commit fails closed without an explicit human committer", () => {
  const graph = new RealityGraph();
  graph.append(worldEvent);
  const proposal = proposalEvent();
  const evaluation = evaluateRealityProposal(graph, proposal, []);

  assert.throws(
    () =>
      commitRealityEvaluation(
        graph,
        proposal,
        evaluation,
        "   ",
        "2026-09-21T00:02:00Z"
      ),
    /explicit human committer/
  );
  assert.equal(graph.events().length, 1);
});

test("commit fails closed when evaluation conflicts remain", () => {
  const graph = new RealityGraph();
  graph.append(worldEvent);
  const proposal = proposalEvent();
  const conflictingRule: ConsequenceRule = {
    id: "rule:conflict",
    derive: () => [{
      id: "overwrite",
      rationale: "Invalid derived overwrite.",
      mutation: {
        type: "upsert_node",
        node: {
          id: "scene:1",
          kind: "scene",
          name: "Derived overwrite",
          status: "candidate",
          attributes: {},
          version: 2,
        },
      },
    }],
  };
  const evaluation = evaluateRealityProposal(
    graph,
    proposal,
    [conflictingRule]
  );

  assert.equal(evaluation.conflicts.length, 1);
  assert.throws(
    () =>
      commitRealityEvaluation(
        graph,
        proposal,
        evaluation,
        "human:editor",
        "2026-09-21T00:02:00Z"
      ),
    /unresolved/
  );
  assert.equal(graph.events().length, 1);
});

test("preflight prevents partial writes when a derived event is invalid", () => {
  const graph = new RealityGraph();
  graph.append(worldEvent);
  const proposal = proposalEvent();
  const invalidRule: ConsequenceRule = {
    id: "rule:invalid-version",
    derive: () => [{
      id: "world-rewrite",
      rationale: "Invalid same-version rewrite.",
      mutation: {
        type: "upsert_node",
        node: {
          id: "world:demo",
          kind: "world",
          name: "Demo rewrite",
          status: "canonical",
          attributes: {},
          version: 1,
        },
      },
    }],
  };
  const evaluation = evaluateRealityProposal(
    graph,
    proposal,
    [invalidRule]
  );

  assert.throws(
    () =>
      commitRealityEvaluation(
        graph,
        proposal,
        evaluation,
        "human:editor",
        "2026-09-21T00:02:00Z"
      ),
    /version must increase/
  );

  assert.equal(graph.events().length, 1);
  assert.equal(graph.node("scene:1"), undefined);
});

test("commit refuses an evaluation from a different proposal", () => {
  const graph = new RealityGraph();
  graph.append(worldEvent);
  const proposal = proposalEvent();
  const evaluation = evaluateRealityProposal(graph, proposal, []);

  const other = {
    ...proposal,
    id: "event:proposal:other",
  };

  assert.throws(
    () =>
      commitRealityEvaluation(
        graph,
        other,
        evaluation,
        "human:editor",
        "2026-09-21T00:02:00Z"
      ),
    /does not belong/
  );
  assert.equal(graph.events().length, 1);
});

test("a preflight plan cannot commit after the Reality Graph frontier moves", () => {
  const graph = new RealityGraph();
  graph.append(worldEvent);
  const proposal = proposalEvent();
  const evaluation = evaluateRealityProposal(graph, proposal, []);
  const plan = previewRealityCanonCommit(
    graph,
    proposal,
    evaluation,
    "human:editor",
    "2026-09-21T00:02:00Z"
  );

  graph.append({
    id: "event:intervening",
    worldId: "world:demo",
    occurredAt: "2026-09-21T00:01:45Z",
    recordedAt: "2026-09-21T00:01:45Z",
    provenance: { sourceType: "human", sourceId: "other" },
    mutation: {
      type: "upsert_node",
      node: {
        id: "object:1",
        kind: "object",
        name: "Intervening object",
        status: "canonical",
        attributes: {},
        version: 1,
      },
    },
  });

  assert.throws(
    () => applyRealityCanonCommitPlan(graph, plan),
    /moved after canon preflight/
  );
  assert.equal(graph.node("scene:1"), undefined);
});
