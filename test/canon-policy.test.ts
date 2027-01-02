import assert from "node:assert/strict";
import test from "node:test";

import type { RealityEvent } from "../src/contracts.js";
import type { HumanReview } from "../src/production/review.js";
import type { RealityEvaluation } from "../src/runtime/evaluation.js";
import {
  inspectRealityCanonCommit,
  REVIEWED_REALITY_CANON_COMMIT_POLICY,
} from "../src/runtime/canon-policy.js";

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

function evaluation(): RealityEvaluation {
  return {
    proposalEventId: proposal.id,
    directMutation: proposal.mutation,
    derived: [],
    conflicts: [],
  };
}

const approval: HumanReview = {
  reviewId: "review:1",
  subjectId: proposal.id,
  reviewerId: "human:reviewer",
  decision: "approved",
  decidedAt: "2026-09-21T00:01:30Z",
  rationale: "Continuity and consequence review passed.",
};

test("inspection exposes typed findings without mutating or throwing", () => {
  const result = inspectRealityCanonCommit(
    proposal,
    evaluation(),
    "",
    "not-a-time"
  );

  assert.equal(result.admissible, false);
  assert.deepEqual(
    result.findings.map(finding => finding.code).sort(),
    ["invalid_commit_time", "missing_committer"]
  );
});

test("reviewed policy binds an explicit approval receipt", () => {
  const result = inspectRealityCanonCommit(
    proposal,
    evaluation(),
    "human:committer",
    "2026-09-21T00:02:00Z",
    [approval],
    REVIEWED_REALITY_CANON_COMMIT_POLICY
  );

  assert.equal(result.admissible, true);
  assert.equal(result.approval?.reviewId, approval.reviewId);
});

test("reviewed policy fails closed when approval is absent", () => {
  const result = inspectRealityCanonCommit(
    proposal,
    evaluation(),
    "human:committer",
    "2026-09-21T00:02:00Z",
    [],
    REVIEWED_REALITY_CANON_COMMIT_POLICY
  );

  assert.equal(result.admissible, false);
  assert.equal(
    result.findings.some(finding => finding.code === "missing_human_review"),
    true
  );
});

test("policy can require reviewer and committer identity to match", () => {
  const result = inspectRealityCanonCommit(
    proposal,
    evaluation(),
    "human:committer",
    "2026-09-21T00:02:00Z",
    [approval],
    {
      ...REVIEWED_REALITY_CANON_COMMIT_POLICY,
      requireReviewerIsCommitter: true,
    }
  );

  assert.equal(result.admissible, false);
  assert.equal(
    result.findings.some(finding => finding.code === "reviewer_mismatch"),
    true
  );
});

test("policy refuses commits that predate their proposal", () => {
  const result = inspectRealityCanonCommit(
    proposal,
    evaluation(),
    "human:committer",
    "2026-09-20T23:59:59Z"
  );

  assert.equal(result.admissible, false);
  assert.equal(
    result.findings.some(finding => finding.code === "commit_precedes_proposal"),
    true
  );
});

test("policy bounds the consequence fan-out", () => {
  const derived = Array.from({ length: 3 }, (_, index) => ({
    id: "d:" + index,
    rationale: "bounded test",
    mutation: {
      type: "upsert_node" as const,
      node: {
        id: "location:" + index,
        kind: "location" as const,
        name: "Location " + index,
        status: "candidate" as const,
        attributes: {},
        version: 1,
      },
    },
  }));
  const result = inspectRealityCanonCommit(
    proposal,
    { ...evaluation(), derived },
    "human:committer",
    "2026-09-21T00:02:00Z",
    [],
    {
      ...REVIEWED_REALITY_CANON_COMMIT_POLICY,
      requireHumanReview: false,
      maxDerivedEvents: 2,
    }
  );

  assert.equal(result.admissible, false);
  assert.equal(
    result.findings.some(finding => finding.code === "derived_limit_exceeded"),
    true
  );
});

test("policy can forbid derived canonical promotion", () => {
  const result = inspectRealityCanonCommit(
    proposal,
    {
      ...evaluation(),
      derived: [{
        id: "d:canonical",
        rationale: "rule tried to promote",
        mutation: {
          type: "upsert_node",
          node: {
            id: "location:1",
            kind: "location",
            name: "Location",
            status: "canonical",
            attributes: {},
            version: 1,
          },
        },
      }],
    },
    "human:committer",
    "2026-09-21T00:02:00Z",
    [],
    {
      ...REVIEWED_REALITY_CANON_COMMIT_POLICY,
      requireHumanReview: false,
      allowedDerivedTruthStatuses: ["candidate", "generated", "observed"],
    }
  );

  assert.equal(result.admissible, false);
  assert.equal(
    result.findings.some(finding => finding.code === "derived_status_forbidden"),
    true
  );
});
