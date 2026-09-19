import {
  EvaluationPolicy,
  PolicyFinding,
  TransitionProposal,
  WorldState,
} from "../contracts.js";

export class RelationshipEndpointPolicy implements EvaluationPolicy {
  readonly id = "relationship-endpoints-exist";
  readonly description =
    "Relationship transitions may reference only entities present in the evaluated world state.";

  evaluate(
    state: WorldState,
    proposal: TransitionProposal
  ): readonly PolicyFinding[] {
    const findings: PolicyFinding[] = [];

    for (const operation of proposal.operations) {
      if (operation.type !== "relationship.add") {
        continue;
      }

      const { relationship } = operation;
      if (!state.entities[relationship.fromEntityId]) {
        findings.push({
          code: "UNKNOWN_RELATIONSHIP_SOURCE",
          severity: "violation",
          message: `Unknown relationship source: ${relationship.fromEntityId}`,
          evidence: { entityId: relationship.fromEntityId },
        });
      }

      if (!state.entities[relationship.toEntityId]) {
        findings.push({
          code: "UNKNOWN_RELATIONSHIP_TARGET",
          severity: "violation",
          message: `Unknown relationship target: ${relationship.toEntityId}`,
          evidence: { entityId: relationship.toEntityId },
        });
      }
    }

    return findings;
  }
}
