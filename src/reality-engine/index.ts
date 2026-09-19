import {
  EvaluationEvidence,
  EvaluationPolicy,
  TransitionEvaluation,
  TransitionOperation,
  TransitionProposal,
  WorldState,
} from "../contracts.js";
import type { ConsequenceRule } from "./consequences.js";
import { operationTargetKey } from "./consequences.js";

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
      throw new Error("Unknown entity: " + operation.entityId);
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

function operationSignature(operation: TransitionOperation): string {
  return JSON.stringify(operation);
}

export class RealityEngine {
  constructor(
    private readonly idFactory: IdFactory,
    private readonly policies: readonly EvaluationPolicy[] = [],
    private readonly consequenceRules: readonly ConsequenceRule[] = []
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
          consequenceRuleIds: this.consequenceRules.map((rule) => rule.id),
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

    if (proposal.baseRevision !== state.revision) {
      findings.push({
        code: "STALE_BASE_REVISION",
        severity: "violation",
        message:
          "Proposal targets revision " +
          proposal.baseRevision +
          ", current canon is revision " +
          state.revision +
          ".",
        evidence: {
          proposalRevision: proposal.baseRevision,
          currentRevision: state.revision,
        },
      });
    }

    if (findings.some((finding) => finding.severity === "violation")) {
      return {
        id: this.idFactory.next("evaluation"),
        proposalId: proposal.id,
        worldId: state.worldId,
        baseRevision: state.revision,
        accepted: false,
        findings,
        evidence,
        derivedOperations: [],
      };
    }

    let directCandidateState = state;
    try {
      for (const operation of proposal.operations) {
        directCandidateState = applyOperation(directCandidateState, operation);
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
        derivedOperations: [],
      };
    }

    const derivations = this.consequenceRules.flatMap((rule) =>
      rule.derive({
        beforeState: state,
        directCandidateState,
        proposal,
      }).map((derivation) => ({
        ruleId: rule.id,
        ...derivation,
      }))
    );

    const directTargets = new Map<string, string>();
    for (const operation of proposal.operations) {
      directTargets.set(operationTargetKey(operation), operationSignature(operation));
    }

    const derivedTargets = new Map<string, string>();
    const derivedOperations: TransitionOperation[] = [];

    for (const derivation of derivations) {
      evidence.push({
        id: this.idFactory.next("evidence"),
        kind: "derived-consequence",
        data: {
          ruleId: derivation.ruleId,
          consequenceId: derivation.id,
          rationale: derivation.rationale,
          operationCount: derivation.operations.length,
          evidence: derivation.evidence ?? {},
        },
      });

      for (const operation of derivation.operations) {
        const target = operationTargetKey(operation);
        const signature = operationSignature(operation);
        const directSignature = directTargets.get(target);
        const priorDerivedSignature = derivedTargets.get(target);

        if (directSignature && directSignature !== signature) {
          findings.push({
            code: "DERIVED_CONSEQUENCE_OVERRIDES_DIRECT_OPERATION",
            severity: "violation",
            message:
              "Derived consequence attempted to overwrite explicit proposal target " +
              target +
              ".",
            evidence: { target, ruleId: derivation.ruleId },
          });
          continue;
        }

        if (priorDerivedSignature && priorDerivedSignature !== signature) {
          findings.push({
            code: "CONFLICTING_DERIVED_CONSEQUENCES",
            severity: "violation",
            message:
              "Two consequence rules produced incompatible effects for " +
              target +
              ".",
            evidence: { target, ruleId: derivation.ruleId },
          });
          continue;
        }

        if (!priorDerivedSignature && !directSignature) {
          derivedTargets.set(target, signature);
          derivedOperations.push(operation);
        }
      }
    }

    if (findings.some((finding) => finding.severity === "violation")) {
      return {
        id: this.idFactory.next("evaluation"),
        proposalId: proposal.id,
        worldId: state.worldId,
        baseRevision: state.revision,
        accepted: false,
        findings,
        evidence,
        derivedOperations,
      };
    }

    let candidateState = directCandidateState;
    try {
      for (const operation of derivedOperations) {
        candidateState = applyOperation(candidateState, operation);
      }
    } catch (error) {
      findings.push({
        code: "INVALID_DERIVED_OPERATION",
        severity: "violation",
        message:
          error instanceof Error
            ? error.message
            : "Invalid derived transition operation",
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
        derivedOperations,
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
        directOperationCount: proposal.operations.length,
        derivedOperationCount: derivedOperations.length,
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
      derivedOperations,
      candidateState,
    };
  }
}
