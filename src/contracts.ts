export type WorldId = string;
export type EntityId = string;
export type RelationshipId = string;
export type SceneId = string;
export type BranchId = string;
export type ProposalId = string;
export type EvaluationId = string;
export type EvidenceId = string;

export type EntityKind =
  | "character"
  | "location"
  | "faction"
  | "object"
  | "concept";

export interface WorldEntity {
  id: EntityId;
  worldId: WorldId;
  kind: EntityKind;
  name: string;
  attributes: Readonly<Record<string, unknown>>;
}

export interface WorldRelationship {
  id: RelationshipId;
  worldId: WorldId;
  fromEntityId: EntityId;
  toEntityId: EntityId;
  type: string;
  attributes: Readonly<Record<string, unknown>>;
}

export interface WorldState {
  worldId: WorldId;
  revision: number;
  entities: Readonly<Record<EntityId, WorldEntity>>;
  relationships: Readonly<Record<RelationshipId, WorldRelationship>>;
}

export interface SetEntityAttributeOperation {
  type: "entity.attribute.set";
  entityId: EntityId;
  key: string;
  value: unknown;
}

export interface AddRelationshipOperation {
  type: "relationship.add";
  relationship: WorldRelationship;
}

export type TransitionOperation =
  | SetEntityAttributeOperation
  | AddRelationshipOperation;

export interface TransitionProposal {
  id: ProposalId;
  worldId: WorldId;
  baseRevision: number;
  sceneId?: SceneId;
  branchId?: BranchId;
  operations: readonly TransitionOperation[];
  proposedBy: string;
  proposedAt: string;
}

export interface EvaluationPolicy {
  id: string;
  description: string;
  evaluate(
    state: WorldState,
    proposal: TransitionProposal
  ): readonly PolicyFinding[];
}

export interface PolicyFinding {
  code: string;
  severity: "warning" | "violation";
  message: string;
  evidence: Readonly<Record<string, unknown>>;
}

export interface EvaluationEvidence {
  id: EvidenceId;
  kind: "input" | "policy-finding" | "derived-consequence" | "derived-state";
  data: Readonly<Record<string, unknown>>;
}

export interface TransitionEvaluation {
  id: EvaluationId;
  proposalId: ProposalId;
  worldId: WorldId;
  baseRevision: number;
  accepted: boolean;
  findings: readonly PolicyFinding[];
  evidence: readonly EvaluationEvidence[];
  /** Deterministic one-hop effects derived from explicit consequence rules. */
  derivedOperations: readonly TransitionOperation[];
  candidateState?: WorldState;
}

export type MediaForgeEvent =
  | {
      type: "world.created";
      worldId: WorldId;
      revision: 0;
      at: string;
    }
  | {
      type: "entity.introduced";
      worldId: WorldId;
      entityId: EntityId;
      entity: WorldEntity;
      revision: number;
      at: string;
    }
  | {
      type: "relationship.changed";
      worldId: WorldId;
      relationshipId: RelationshipId;
      relationship: WorldRelationship;
      revision: number;
      at: string;
    }
  | {
      type: "scene.proposed";
      worldId: WorldId;
      sceneId: SceneId;
      at: string;
    }
  | {
      type: "transition.proposed";
      worldId: WorldId;
      proposalId: ProposalId;
      at: string;
    }
  | {
      type: "transition.evaluated";
      worldId: WorldId;
      proposalId: ProposalId;
      evaluationId: EvaluationId;
      accepted: boolean;
      at: string;
    }
  | {
      type: "canon.committed";
      worldId: WorldId;
      proposalId: ProposalId;
      evaluationId: EvaluationId;
      revision: number;
      operations: readonly TransitionOperation[];
      at: string;
    };
