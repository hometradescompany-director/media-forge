import {
  EntityId,
  EvaluationPolicy,
  MediaForgeEvent,
  TransitionEvaluation,
  TransitionProposal,
  WorldEntity,
  WorldId,
  WorldRelationship,
  WorldState,
} from "../contracts.js";
import { IdFactory, RealityEngine } from "../reality-engine/index.js";
import type { ConsequenceRule } from "../reality-engine/consequences.js";

export class SequentialIdFactory implements IdFactory {
  private value = 0;

  next(prefix: string): string {
    this.value += 1;
    return `${prefix}-${this.value}`;
  }
}

export class WorldWeaver {
  private readonly worlds = new Map<WorldId, WorldState>();
  private readonly events: MediaForgeEvent[] = [];
  private readonly evaluations = new Map<string, TransitionEvaluation>();
  private readonly proposals = new Map<string, TransitionProposal>();
  private readonly realityEngine: RealityEngine;

  constructor(
    private readonly idFactory: IdFactory = new SequentialIdFactory(),
    policies: readonly EvaluationPolicy[] = [],
    consequenceRules: readonly ConsequenceRule[] = []
  ) {
    this.realityEngine = new RealityEngine(idFactory, policies, consequenceRules);
  }

  createWorld(worldId: WorldId, at = new Date().toISOString()): WorldState {
    if (this.worlds.has(worldId)) {
      throw new Error(`World already exists: ${worldId}`);
    }

    const state: WorldState = {
      worldId,
      revision: 0,
      entities: {},
      relationships: {},
    };

    this.worlds.set(worldId, state);
    this.events.push({ type: "world.created", worldId, revision: 0, at });
    return state;
  }

  getWorld(worldId: WorldId): WorldState {
    const world = this.worlds.get(worldId);
    if (!world) {
      throw new Error(`Unknown world: ${worldId}`);
    }
    return world;
  }

  introduceEntity(
    entity: WorldEntity,
    at = new Date().toISOString()
  ): WorldState {
    const world = this.getWorld(entity.worldId);
    if (world.entities[entity.id]) {
      throw new Error(`Entity already exists: ${entity.id}`);
    }

    const next: WorldState = {
      ...world,
      revision: world.revision + 1,
      entities: {
        ...world.entities,
        [entity.id]: entity,
      },
    };

    this.worlds.set(entity.worldId, next);
    this.events.push({
      type: "entity.introduced",
      worldId: entity.worldId,
      entityId: entity.id,
      entity,
      revision: next.revision,
      at,
    });
    return next;
  }

  addRelationship(
    relationship: WorldRelationship,
    at = new Date().toISOString()
  ): WorldState {
    const world = this.getWorld(relationship.worldId);
    this.assertEntity(world, relationship.fromEntityId);
    this.assertEntity(world, relationship.toEntityId);

    const next: WorldState = {
      ...world,
      revision: world.revision + 1,
      relationships: {
        ...world.relationships,
        [relationship.id]: relationship,
      },
    };

    this.worlds.set(relationship.worldId, next);
    this.events.push({
      type: "relationship.changed",
      worldId: relationship.worldId,
      relationshipId: relationship.id,
      relationship,
      revision: next.revision,
      at,
    });
    return next;
  }

  propose(
    proposal: TransitionProposal,
    at = new Date().toISOString()
  ): TransitionProposal {
    this.getWorld(proposal.worldId);
    this.proposals.set(proposal.id, proposal);
    this.events.push({
      type: "transition.proposed",
      worldId: proposal.worldId,
      proposalId: proposal.id,
      at,
    });
    return proposal;
  }

  evaluate(
    proposalId: string,
    at = new Date().toISOString()
  ): TransitionEvaluation {
    const proposal = this.proposals.get(proposalId);
    if (!proposal) {
      throw new Error(`Unknown proposal: ${proposalId}`);
    }

    const evaluation = this.realityEngine.evaluate(
      this.getWorld(proposal.worldId),
      proposal
    );
    this.evaluations.set(evaluation.id, evaluation);
    this.events.push({
      type: "transition.evaluated",
      worldId: proposal.worldId,
      proposalId: proposal.id,
      evaluationId: evaluation.id,
      accepted: evaluation.accepted,
      at,
    });
    return evaluation;
  }

  commit(
    proposalId: string,
    evaluationId: string,
    at = new Date().toISOString()
  ): WorldState {
    const proposal = this.proposals.get(proposalId);
    const evaluation = this.evaluations.get(evaluationId);

    if (!proposal || !evaluation) {
      throw new Error("Proposal and evaluation must exist before commit");
    }
    if (evaluation.proposalId !== proposal.id) {
      throw new Error("Evaluation does not belong to proposal");
    }
    if (!evaluation.accepted || !evaluation.candidateState) {
      throw new Error("Rejected evaluation cannot be committed");
    }

    const current = this.getWorld(proposal.worldId);
    if (current.revision !== evaluation.baseRevision) {
      throw new Error(
        "Canon moved after evaluation; proposal must be re-evaluated"
      );
    }

    this.worlds.set(proposal.worldId, evaluation.candidateState);
    this.events.push({
      type: "canon.committed",
      worldId: proposal.worldId,
      proposalId,
      evaluationId,
      revision: evaluation.candidateState.revision,
      operations: [...proposal.operations, ...evaluation.derivedOperations],
      at,
    });

    return evaluation.candidateState;
  }

  history(): readonly MediaForgeEvent[] {
    return [...this.events];
  }

  private assertEntity(world: WorldState, entityId: EntityId): void {
    if (!world.entities[entityId]) {
      throw new Error(`Unknown entity: ${entityId}`);
    }
  }
}
