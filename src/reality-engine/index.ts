import {
  EvaluationEvidence,
  EvaluationPolicy,
  TransitionEvaluation,
  TransitionOperation,
  TransitionProposal,
  WorldState,
} from "../contracts.js";

export interface IdFactory {
  next(prefix: string): string;
}

function applyOperation(
  state: WorldState,
  operation: TransitionOperation
): WorldState {
  if (operation.type === "entity.attribute.set") {
    const entity = state.entities[operation.entityId];
    if (!entity) {
      throw new Error(`Unknown entity: ${operation.entityId}`);
    }

    return {
      ...state,
      entities: {
        ...state.entities,
        [entity.id]: {
          ...entity,
          attributes: {
            ...entity.attributes,
            [operation.key]: operation.value,
          },
        },
      },
    };
  }

  if (operation.relationship.worldId !== state.worldId) {
    throw new Error("Relationship belongs to another world");
  }

  return {
    ...state,
    relationships: {
      ...state.relationships,
      [operation.relationship.id]: operation.relationship,
    },
  };
}

export class RealityEngine {
  constructor(
    private readonly idFactory: IdFactory,
    private readonly policies: readonly EvaluationPolicy[] = []
  ) {}

  evaluate(
    state: WorldState,
    proposal: TransitionProposal
  ): TransitionEvaluation {
    if (proposal.worldId !== state.worldId) {
      throw new Error("Proposal belongs to another world");
    }

    const findings = this.policies.flatMap((policy) =>
      policy.evaluate(state, proposal)
    );

    const evidence: EvaluationEvidence[] = [
      {
        id: this.idFactory.next("evidence"),
        kind: "input",
        data: {
          worldId: state.worldId,
          baseRevision: state.revision,
          proposalId: proposal.id,
          policyIds: this.policies.map((policy) => policy.id),
        },
      },
      ...findings.map((finding) => ({
        id: this.idFactory.next("evidence"),
        kind: "policy-finding" as const,
        data: {
          code: finding.code,
          severity: finding.severity,
          message: finding.message,
          evidence: finding.evidence,
        },
      })),
    ];

    const revisionMismatch = proposal.baseRevision !== state.revision;
    if (revisionMismatch) {
      findings.push({
        code: "STALE_BASE_REVISION",
        severity: "violation",
        message: `Proposal targets revision ${proposal.baseRevision}, current canon is revision ${state.revision}.`,
        evidence: {
          proposalRevision: proposal.baseRevision,
          currentRevision: state.revision,
        },
      });
    }

    const accepted = !findings.some(
      (finding) => finding.severity === "violation"
    );

    if (!accepted) {
      return {
        id: this.idFactory.next("evaluation"),
        proposalId: proposal.id,
        worldId: state.worldId,
        baseRevision: state.revision,
        accepted: false,
        findings,
        evidence,
      };
    }

    let candidateState = state;
    try {
      for (const operation of proposal.operations) {
        candidateState = applyOperation(candidateState, operation);
      }
    } catch (error) {
      findings.push({
        code: "INVALID_OPERATION",
        severity: "violation",
        message:
          error instanceof Error ? error.message : "Invalid transition operation",
        evidence: {},
      });

      return {
        id: this.idFactory.next("evaluation"),
        proposalId: proposal.id,
        worldId: state.worldId,
        baseRevision: state.revision,
        accepted: false,
        findings,
        evidence,
      };
    }

    candidateState = {
      ...candidateState,
      revision: state.revision + 1,
    };

    evidence.push({
      id: this.idFactory.next("evidence"),
      kind: "derived-state",
      data: {
        worldId: candidateState.worldId,
        candidateRevision: candidateState.revision,
      },
    });

    return {
      id: this.idFactory.next("evaluation"),
      proposalId: proposal.id,
      worldId: state.worldId,
      baseRevision: state.revision,
      accepted: true,
      findings,
      evidence,
      candidateState,
    };
  }
}
