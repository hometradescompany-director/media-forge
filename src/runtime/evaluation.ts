import type {
  RealityEvent,
  RealityMutation,
} from "../contracts.js";
import { RealityGraph } from "../reality-graph.js";

export interface RealityEvaluationContext {
  graph: RealityGraph;
  proposalEvent: RealityEvent;
}

export interface ConsequenceDerivation {
  id: string;
  rationale: string;
  mutation: RealityMutation;
  evidence?: Readonly<Record<string, unknown>>;
}

export interface ConsequenceRule {
  readonly id: string;
  derive(
    context: RealityEvaluationContext
  ): readonly ConsequenceDerivation[];
}

export interface RealityEvaluation {
  proposalEventId: string;
  directMutation: RealityMutation;
  derived: readonly ConsequenceDerivation[];
  conflicts: readonly string[];
}

function mutationTargetKey(mutation: RealityMutation): string {
  switch (mutation.type) {
    case "upsert_node":
      return "node:" + mutation.node.id;
    case "upsert_edge":
      return "edge:" + mutation.edge.id;
    case "supersede_node":
      return "node:" + mutation.nodeId;
    case "supersede_edge":
      return "edge:" + mutation.edgeId;
  }
}

export function evaluateRealityProposal(
  graph: RealityGraph,
  proposalEvent: RealityEvent,
  rules: readonly ConsequenceRule[]
): RealityEvaluation {
  const directTarget = mutationTargetKey(proposalEvent.mutation);
  const derived = rules.flatMap(rule =>
    rule.derive({ graph, proposalEvent }).map(result => ({
      ...result,
      id: rule.id + ":" + result.id,
    }))
  );

  const seenTargets = new Map<string, string>();
  const conflicts: string[] = [];

  for (const derivation of derived) {
    const target = mutationTargetKey(derivation.mutation);

    if (target === directTarget) {
      conflicts.push(
        "derived mutation " +
          derivation.id +
          " conflicts with explicit proposal target " +
          target
      );
      continue;
    }

    const prior = seenTargets.get(target);
    if (prior) {
      conflicts.push(
        "derived mutations " + prior + " and " + derivation.id +
          " conflict on " + target
      );
      continue;
    }

    seenTargets.set(target, derivation.id);
  }

  return {
    proposalEventId: proposalEvent.id,
    directMutation: proposalEvent.mutation,
    derived,
    conflicts,
  };
}
