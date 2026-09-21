import type {
  RealityEvent,
  RealityMutation,
} from "../contracts.js";
import { RealityGraph } from "../reality-graph.js";
import { mutationTargetKey } from "./mutation-target.js";
import type { RealityEvaluation } from "./evaluation.js";
import { replayRealityEvents } from "./replay.js";

export const REALITY_CANON_COMMIT_CONTRACT =
  "RealityCanonCommit/v1" as const;

export interface RealityCanonCommitReceipt {
  contract: typeof REALITY_CANON_COMMIT_CONTRACT;
  proposalEventId: string;
  worldId: string;
  committedBy: string;
  committedAt: string;
  emittedEventIds: readonly string[];
  derivedIds: readonly string[];
}

export interface RealityCanonCommitPlan {
  receipt: RealityCanonCommitReceipt;
  events: readonly RealityEvent[];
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

function assertEvaluationMatchesProposal(
  proposalEvent: RealityEvent,
  evaluation: RealityEvaluation
): void {
  if (evaluation.proposalEventId !== proposalEvent.id) {
    throw new Error(
      "Reality evaluation does not belong to the supplied proposal event"
    );
  }

  const proposedTarget = mutationTargetKey(proposalEvent.mutation);
  const evaluatedTarget = mutationTargetKey(evaluation.directMutation);

  if (proposedTarget !== evaluatedTarget) {
    throw new Error(
      "Reality evaluation target does not match the supplied proposal"
    );
  }
}

export function buildRealityCanonCommitPlan(
  proposalEvent: RealityEvent,
  evaluation: RealityEvaluation,
  committedBy: string,
  at: string
): RealityCanonCommitPlan {
  if (!committedBy.trim()) {
    throw new Error("Reality canon commit requires an explicit human committer");
  }

  if (evaluation.conflicts.length > 0) {
    throw new Error(
      "Reality canon commit blocked by unresolved conflicts: " +
        evaluation.conflicts.join(" | ")
    );
  }

  assertEvaluationMatchesProposal(proposalEvent, evaluation);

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
    receipt: {
      contract: REALITY_CANON_COMMIT_CONTRACT,
      proposalEventId: proposalEvent.id,
      worldId: proposalEvent.worldId,
      committedBy,
      committedAt: at,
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
  at: string
): RealityCanonCommitPlan {
  const plan = buildRealityCanonCommitPlan(
    proposalEvent,
    evaluation,
    committedBy,
    at
  );

  replayRealityEvents([...graph.events(), ...plan.events]);

  return plan;
}

export function commitRealityEvaluation(
  graph: RealityGraph,
  proposalEvent: RealityEvent,
  evaluation: RealityEvaluation,
  committedBy: string,
  at: string
): RealityCanonCommitReceipt {
  const plan = previewRealityCanonCommit(
    graph,
    proposalEvent,
    evaluation,
    committedBy,
    at
  );

  for (const event of plan.events) {
    graph.append(event);
  }

  return plan.receipt;
}
