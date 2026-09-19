import type {
  TransitionOperation,
  TransitionProposal,
  WorldState,
} from "../contracts.js";

export interface ConsequenceContext {
  /** Canonical state before the proposal. */
  beforeState: WorldState;
  /** State after explicit proposal operations, before any derived consequence. */
  directCandidateState: WorldState;
  proposal: TransitionProposal;
}

export interface ConsequenceDerivation {
  id: string;
  rationale: string;
  operations: readonly TransitionOperation[];
  evidence?: Readonly<Record<string, unknown>>;
}

/**
 * Consequence rules are deterministic product logic.
 *
 * All rules in one evaluation observe the same direct candidate. Derived
 * consequences do not recursively trigger more rules in the same turn. That
 * bounded one-hop rule prevents hidden runaway cascades and makes every
 * generated effect reviewable in the evaluation evidence.
 */
export interface ConsequenceRule {
  readonly id: string;
  derive(context: ConsequenceContext): readonly ConsequenceDerivation[];
}

/** Stable logical target used to detect silent overwrites. */
export function operationTargetKey(operation: TransitionOperation): string {
  if (operation.type === "entity.attribute.set") {
    return "entity:" + operation.entityId + ":attribute:" + operation.key;
  }
  return "relationship:" + operation.relationship.id;
}
