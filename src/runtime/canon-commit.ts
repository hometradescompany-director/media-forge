import type {
  RealityEvent,
  RealityMutation,
} from "../contracts.js";
import type { HumanReview } from "../production/review.js";
import { RealityGraph } from "../reality-graph.js";
import type { RealityEvaluation } from "./evaluation.js";
import {
  assertRealityCanonCommitAdmissible,
  DEFAULT_REALITY_CANON_COMMIT_POLICY,
  inspectRealityCanonCommit,
  type RealityCanonCommitInspection,
  type RealityCanonCommitPolicy,
} from "./canon-policy.js";
import { replayRealityEvents } from "./replay.js";

export const REALITY_CANON_COMMIT_CONTRACT =
  "RealityCanonCommit/v1" as const;

export interface RealityCanonCommitReceipt {
  contract: typeof REALITY_CANON_COMMIT_CONTRACT;
  proposalEventId: string;
  worldId: string;
  committedBy: string;
  committedAt: string;
  approvalReviewId?: string;
  parentEventCountBefore: number;
  parentEventCountAfter: number;
  parentLastEventIdBefore?: string;
  emittedEventIds: readonly string[];
  derivedIds: readonly string[];
}

export interface RealityCanonCommitPlan {
  receipt: RealityCanonCommitReceipt;
  inspection: RealityCanonCommitInspection;
  events: readonly RealityEvent[];
}

export interface RealityCanonCommitOptions {
  reviews?: readonly HumanReview[];
  policy?: RealityCanonCommitPolicy;
}

function canonicalizeExplicitMutation(
  mutation: RealityMutation
): RealityMutation {
  switch (mutation.type) {
    case "upsert_node":
      return {
        ...mutation,
        node: {
          ...mutation.node,
          status: "canonical",
        },
      };

    case "upsert_edge":
      return {
        ...mutation,
        edge: {
          ...mutation.edge,
          status: "canonical",
        },
      };

    case "supersede_node":
    case "supersede_edge":
      return structuredClone(mutation);
  }
}

export function buildRealityCanonCommitPlan(
  graph: RealityGraph,
  proposalEvent: RealityEvent,
  evaluation: RealityEvaluation,
  committedBy: string,
  at: string,
  options: RealityCanonCommitOptions = {}
): RealityCanonCommitPlan {
  const policy =
    options.policy ?? DEFAULT_REALITY_CANON_COMMIT_POLICY;
  const reviews = options.reviews ?? [];
  const inspection = inspectRealityCanonCommit(
    proposalEvent,
    evaluation,
    committedBy,
    at,
    reviews,
    policy
  );

  assertRealityCanonCommitAdmissible(inspection);

  const parentEvents = graph.events();

  const directEvent: RealityEvent = {
    id: proposalEvent.id + ":canon",
    worldId: proposalEvent.worldId,
    occurredAt: at,
    recordedAt: at,
    provenance: {
      sourceType: "human",
      sourceId: committedBy,
      actorId: committedBy,
    },
    mutation: canonicalizeExplicitMutation(evaluation.directMutation),
  };

  const derivedEvents = evaluation.derived.map((derivation, index) => ({
    id: proposalEvent.id + ":derived:" + index,
    worldId: proposalEvent.worldId,
    occurredAt: at,
    recordedAt: at,
    provenance: {
      sourceType: "system" as const,
      sourceId: derivation.id,
      actorId: committedBy,
    },
    mutation: structuredClone(derivation.mutation),
  }));

  const events = [directEvent, ...derivedEvents];

  return {
    events,
    inspection,
    receipt: {
      contract: REALITY_CANON_COMMIT_CONTRACT,
      proposalEventId: proposalEvent.id,
      worldId: proposalEvent.worldId,
      committedBy,
      committedAt: at,
      approvalReviewId: inspection.approval?.reviewId,
      parentEventCountBefore: parentEvents.length,
      parentEventCountAfter: parentEvents.length + events.length,
      parentLastEventIdBefore: parentEvents.at(-1)?.id,
      emittedEventIds: events.map(event => event.id),
      derivedIds: evaluation.derived.map(derivation => derivation.id),
    },
  };
}

export function previewRealityCanonCommit(
  graph: RealityGraph,
  proposalEvent: RealityEvent,
  evaluation: RealityEvaluation,
  committedBy: string,
  at: string,
  options: RealityCanonCommitOptions = {}
): RealityCanonCommitPlan {
  const plan = buildRealityCanonCommitPlan(
    graph,
    proposalEvent,
    evaluation,
    committedBy,
    at,
    options
  );

  replayRealityEvents([...graph.events(), ...plan.events]);

  return plan;
}

function assertFrontierUnchanged(
  graph: RealityGraph,
  plan: RealityCanonCommitPlan
): void {
  const current = graph.events();

  if (current.length !== plan.receipt.parentEventCountBefore) {
    throw new Error(
      "Reality Graph moved after canon preflight; rebuild commit plan"
    );
  }

  if (
    current.at(-1)?.id !== plan.receipt.parentLastEventIdBefore
  ) {
    throw new Error(
      "Reality Graph frontier changed after canon preflight; rebuild commit plan"
    );
  }
}

export function applyRealityCanonCommitPlan(
  graph: RealityGraph,
  plan: RealityCanonCommitPlan
): RealityCanonCommitReceipt {
  assertFrontierUnchanged(graph, plan);

  replayRealityEvents([...graph.events(), ...plan.events]);

  for (const event of plan.events) {
    graph.append(event);
  }

  return plan.receipt;
}

export function commitRealityEvaluation(
  graph: RealityGraph,
  proposalEvent: RealityEvent,
  evaluation: RealityEvaluation,
  committedBy: string,
  at: string,
  options: RealityCanonCommitOptions = {}
): RealityCanonCommitReceipt {
  const plan = previewRealityCanonCommit(
    graph,
    proposalEvent,
    evaluation,
    committedBy,
    at,
    options
  );

  return applyRealityCanonCommitPlan(graph, plan);
}
