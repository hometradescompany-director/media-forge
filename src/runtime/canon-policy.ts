import type { TruthStatus, RealityEvent } from "../contracts.js";
import type { HumanReview } from "../production/review.js";
import { requireHumanApproval } from "../production/review.js";
import type { RealityEvaluation } from "./evaluation.js";
import { mutationTargetKey } from "./mutation-target.js";

export type RealityCanonCommitFindingCode =
  | "missing_committer"
  | "invalid_commit_time"
  | "commit_precedes_proposal"
  | "proposal_mismatch"
  | "proposal_target_mismatch"
  | "unresolved_conflict"
  | "derived_limit_exceeded"
  | "derived_status_forbidden"
  | "missing_human_review"
  | "reviewer_mismatch";

export interface RealityCanonCommitFinding {
  code: RealityCanonCommitFindingCode;
  message: string;
  subjectId: string;
}

export interface RealityCanonCommitPolicy {
  requireHumanReview: boolean;
  requireReviewerIsCommitter: boolean;
  maxDerivedEvents: number;
  allowedDerivedTruthStatuses: readonly TruthStatus[];
  requireCommitAtOrAfterProposal: boolean;
}

export interface RealityCanonCommitInspection {
  admissible: boolean;
  findings: readonly RealityCanonCommitFinding[];
  approval?: HumanReview;
}

export const DEFAULT_REALITY_CANON_COMMIT_POLICY: RealityCanonCommitPolicy = {
  requireHumanReview: false,
  requireReviewerIsCommitter: false,
  maxDerivedEvents: 64,
  allowedDerivedTruthStatuses: [
    "candidate",
    "observed",
    "generated",
    "canonical",
    "superseded",
  ],
  requireCommitAtOrAfterProposal: true,
};

export const REVIEWED_REALITY_CANON_COMMIT_POLICY: RealityCanonCommitPolicy = {
  ...DEFAULT_REALITY_CANON_COMMIT_POLICY,
  requireHumanReview: true,
  requireReviewerIsCommitter: false,
};

function truthStatusOfMutation(
  mutation: RealityEvaluation["derived"][number]["mutation"]
): TruthStatus | undefined {
  switch (mutation.type) {
    case "upsert_node":
      return mutation.node.status;
    case "upsert_edge":
      return mutation.edge.status;
    case "supersede_node":
    case "supersede_edge":
      return undefined;
  }
}

function push(
  findings: RealityCanonCommitFinding[],
  code: RealityCanonCommitFindingCode,
  message: string,
  subjectId: string
): void {
  findings.push({ code, message, subjectId });
}

export function inspectRealityCanonCommit(
  proposalEvent: RealityEvent,
  evaluation: RealityEvaluation,
  committedBy: string,
  at: string,
  reviews: readonly HumanReview[] = [],
  policy: RealityCanonCommitPolicy = DEFAULT_REALITY_CANON_COMMIT_POLICY
): RealityCanonCommitInspection {
  const findings: RealityCanonCommitFinding[] = [];
  let approval: HumanReview | undefined;

  if (!committedBy.trim()) {
    push(
      findings,
      "missing_committer",
      "Reality canon commit requires an explicit human committer",
      proposalEvent.id
    );
  }

  const parsedCommitTime = Date.parse(at);
  if (!Number.isFinite(parsedCommitTime)) {
    push(
      findings,
      "invalid_commit_time",
      "Reality canon commit requires a valid commit timestamp",
      proposalEvent.id
    );
  }

  const parsedProposalTime = Date.parse(proposalEvent.occurredAt);
  if (
    policy.requireCommitAtOrAfterProposal &&
    Number.isFinite(parsedCommitTime) &&
    Number.isFinite(parsedProposalTime) &&
    parsedCommitTime < parsedProposalTime
  ) {
    push(
      findings,
      "commit_precedes_proposal",
      "Commit timestamp precedes the proposal event",
      proposalEvent.id
    );
  }

  if (evaluation.proposalEventId !== proposalEvent.id) {
    push(
      findings,
      "proposal_mismatch",
      "Reality evaluation does not belong to the supplied proposal event",
      proposalEvent.id
    );
  } else {
    const proposedTarget = mutationTargetKey(proposalEvent.mutation);
    const evaluatedTarget = mutationTargetKey(evaluation.directMutation);
    if (proposedTarget !== evaluatedTarget) {
      push(
        findings,
        "proposal_target_mismatch",
        "Reality evaluation target does not match the supplied proposal",
        proposalEvent.id
      );
    }
  }

  for (const conflict of evaluation.conflicts) {
    push(
      findings,
      "unresolved_conflict",
      conflict,
      proposalEvent.id
    );
  }

  if (evaluation.derived.length > policy.maxDerivedEvents) {
    push(
      findings,
      "derived_limit_exceeded",
      "Derived event count exceeds commit policy limit of " +
        policy.maxDerivedEvents,
      proposalEvent.id
    );
  }

  const allowedStatuses = new Set(policy.allowedDerivedTruthStatuses);
  for (const derivation of evaluation.derived) {
    const status = truthStatusOfMutation(derivation.mutation);
    if (status !== undefined && !allowedStatuses.has(status)) {
      push(
        findings,
        "derived_status_forbidden",
        "Derived mutation " + derivation.id + " has forbidden truth status " + status,
        derivation.id
      );
    }
  }

  if (policy.requireHumanReview) {
    try {
      approval = requireHumanApproval(reviews, proposalEvent.id);
    } catch (error) {
      push(
        findings,
        "missing_human_review",
        error instanceof Error ? error.message : "Human approval is required",
        proposalEvent.id
      );
    }

    if (
      approval &&
      policy.requireReviewerIsCommitter &&
      approval.reviewerId !== committedBy
    ) {
      push(
        findings,
        "reviewer_mismatch",
        "Committer must be the reviewer named by the governing policy",
        proposalEvent.id
      );
    }
  }

  return {
    admissible: findings.length === 0,
    findings,
    approval,
  };
}

export function assertRealityCanonCommitAdmissible(
  inspection: RealityCanonCommitInspection
): void {
  if (inspection.admissible) {
    return;
  }

  throw new Error(
    "Reality canon commit blocked: " +
      inspection.findings.map(finding => finding.message).join(" | ")
  );
}
