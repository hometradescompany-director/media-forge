import type {
  TransitionEvaluation,
  TransitionProposal,
  WorldState,
} from "../contracts.js";
import type {
  ConsequenceContext,
  ConsequenceDerivation,
  ConsequenceRule,
} from "../reality-engine/consequences.js";
import { WorldWeaver } from "../world-weaver/index.js";

export type XianxiaChoiceId = "force" | "guile" | "restraint";

export interface XianxiaAgencyIds {
  protagonistId: string;
  rivalId: string;
  sectId: string;
  locationId: string;
}

export interface XianxiaAgencySession {
  weaver: WorldWeaver;
  worldId: string;
  ids: XianxiaAgencyIds;
}

export interface XianxiaTurnInput {
  sceneId: string;
  choice: XianxiaChoiceId;
  proposedBy: string;
  at?: string;
}

export interface XianxiaChronicleBeat {
  worldId: string;
  sceneId: string;
  revision: number;
  choice: XianxiaChoiceId;
  title: string;
  prose: string;
  continuityAnchors: readonly string[];
}

export interface XianxiaTurnResult {
  proposal: TransitionProposal;
  evaluation: TransitionEvaluation;
  state: WorldState;
  chronicle: XianxiaChronicleBeat;
}

const CHOICE_ATTRIBUTE = "agency.choice";

function numericAttribute(
  state: WorldState,
  entityId: string,
  key: string
): number {
  const value = state.entities[entityId]?.attributes[key];
  return typeof value === "number" ? value : 0;
}

function bounded(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(maximum, value));
}

export class XianxiaAgencyConsequenceRule implements ConsequenceRule {
  readonly id = "xianxia.agency.choice-consequences/v1";

  derive(context: ConsequenceContext): readonly ConsequenceDerivation[] {
    const choiceOperation = context.proposal.operations.find(
      (operation) =>
        operation.type === "entity.attribute.set" &&
        operation.key === CHOICE_ATTRIBUTE
    );

    if (!choiceOperation || choiceOperation.type !== "entity.attribute.set") {
      return [];
    }

    const actor = context.beforeState.entities[choiceOperation.entityId];
    if (!actor || actor.kind !== "character") return [];

    const choice = choiceOperation.value;
    if (choice !== "force" && choice !== "guile" && choice !== "restraint") {
      return [];
    }

    const qi = numericAttribute(
      context.beforeState,
      choiceOperation.entityId,
      "qi"
    );
    const standing = numericAttribute(
      context.beforeState,
      choiceOperation.entityId,
      "standing"
    );
    const secrecy = numericAttribute(
      context.beforeState,
      choiceOperation.entityId,
      "secrecy"
    );

    const deltas: Record<XianxiaChoiceId, readonly [number, number, number]> = {
      force: [2, 2, -2],
      guile: [1, 1, 2],
      restraint: [1, -1, 1],
    };

    const [qiDelta, standingDelta, secrecyDelta] = deltas[choice];

    return [
      {
        id:
          "xianxia-choice:" +
          context.proposal.id +
          ":" +
          choice,
        rationale:
          "Agency choices alter cultivation, social standing, and secrecy without silently committing canon.",
        operations: [
          {
            type: "entity.attribute.set",
            entityId: choiceOperation.entityId,
            key: "qi",
            value: Math.max(0, qi + qiDelta),
          },
          {
            type: "entity.attribute.set",
            entityId: choiceOperation.entityId,
            key: "standing",
            value: bounded(standing + standingDelta, -10, 10),
          },
          {
            type: "entity.attribute.set",
            entityId: choiceOperation.entityId,
            key: "secrecy",
            value: bounded(secrecy + secrecyDelta, 0, 10),
          },
        ],
        evidence: {
          choice,
          actorId: choiceOperation.entityId,
          before: { qi, standing, secrecy },
          deltas: { qi: qiDelta, standing: standingDelta, secrecy: secrecyDelta },
        },
      },
    ];
  }
}

export function createXianxiaAgencySession(
  worldId = "xianxia-agency-demo"
): XianxiaAgencySession {
  const ids: XianxiaAgencyIds = {
    protagonistId: "protagonist",
    rivalId: "rival",
    sectId: "azure-cloud-sect",
    locationId: "jade-bell-courtyard",
  };

  const weaver = new WorldWeaver(
    undefined,
    [],
    [new XianxiaAgencyConsequenceRule()]
  );

  weaver.createWorld(worldId);

  weaver.introduceEntity({
    id: ids.protagonistId,
    worldId,
    kind: "character",
    name: "Lin Jian",
    attributes: {
      qi: 3,
      standing: 0,
      secrecy: 5,
      realm: "Body Tempering",
      path: "Unwritten",
    },
  });

  weaver.introduceEntity({
    id: ids.rivalId,
    worldId,
    kind: "character",
    name: "Wei Rong",
    attributes: {
      qi: 4,
      standing: 2,
      secrecy: 3,
      realm: "Body Tempering",
    },
  });

  weaver.introduceEntity({
    id: ids.sectId,
    worldId,
    kind: "faction",
    name: "Azure Cloud Sect",
    attributes: {
      doctrine: "Strength must remain answerable to consequence.",
    },
  });

  weaver.introduceEntity({
    id: ids.locationId,
    worldId,
    kind: "location",
    name: "Jade Bell Courtyard",
    attributes: {
      danger: 2,
      witnesses: "disciples",
    },
  });

  weaver.addRelationship({
    id: "protagonist-membership",
    worldId,
    fromEntityId: ids.protagonistId,
    toEntityId: ids.sectId,
    type: "member_of",
    attributes: { rank: "outer disciple" },
  });

  weaver.addRelationship({
    id: "protagonist-rivalry",
    worldId,
    fromEntityId: ids.protagonistId,
    toEntityId: ids.rivalId,
    type: "rival_of",
    attributes: { intensity: 2 },
  });

  return { weaver, worldId, ids };
}

export function applyXianxiaAgencyTurn(
  session: XianxiaAgencySession,
  input: XianxiaTurnInput
): XianxiaTurnResult {
  const { weaver, worldId, ids } = session;
  const base = weaver.getWorld(worldId);
  const at = input.at ?? new Date().toISOString();

  const proposal: TransitionProposal = {
    id:
      "xianxia:" +
      input.sceneId +
      ":r" +
      base.revision +
      ":" +
      input.choice,
    worldId,
    baseRevision: base.revision,
    sceneId: input.sceneId,
    operations: [
      {
        type: "entity.attribute.set",
        entityId: ids.protagonistId,
        key: CHOICE_ATTRIBUTE,
        value: input.choice,
      },
    ],
    proposedBy: input.proposedBy,
    proposedAt: at,
  };

  weaver.propose(proposal, at);
  const evaluation = weaver.evaluate(proposal.id, at);

  if (!evaluation.accepted) {
    throw new Error(
      "Xianxia agency turn was rejected: " +
        evaluation.findings.map((finding) => finding.code).join(",")
    );
  }

  const state = weaver.commit(proposal.id, evaluation.id, at);
  const chronicle = projectXianxiaChronicle(
    state,
    ids,
    input.sceneId,
    input.choice
  );

  return { proposal, evaluation, state, chronicle };
}

export function projectXianxiaChronicle(
  state: WorldState,
  ids: XianxiaAgencyIds,
  sceneId: string,
  choice: XianxiaChoiceId
): XianxiaChronicleBeat {
  const protagonist = state.entities[ids.protagonistId];
  const rival = state.entities[ids.rivalId];
  const location = state.entities[ids.locationId];

  if (!protagonist || !rival || !location) {
    throw new Error("Xianxia chronicle projection requires seeded agency entities");
  }

  const qi = numericAttribute(state, ids.protagonistId, "qi");
  const standing = numericAttribute(state, ids.protagonistId, "standing");
  const secrecy = numericAttribute(state, ids.protagonistId, "secrecy");

  const proseByChoice: Record<XianxiaChoiceId, string> = {
    force:
      protagonist.name +
      " answered " +
      rival.name +
      " openly in the " +
      location.name +
      ", trading secrecy for visible strength.",
    guile:
      protagonist.name +
      " let " +
      rival.name +
      " believe the obvious story in the " +
      location.name +
      ", advancing while keeping the deeper path obscured.",
    restraint:
      protagonist.name +
      " refused the easy escalation before " +
      rival.name +
      " in the " +
      location.name +
      ", preserving room for a later move.",
  };

  return {
    worldId: state.worldId,
    sceneId,
    revision: state.revision,
    choice,
    title: "Jade Bell Choice: " + choice,
    prose: proseByChoice[choice],
    continuityAnchors: [
      "qi=" + qi,
      "standing=" + standing,
      "secrecy=" + secrecy,
      "realm=" + String(protagonist.attributes.realm ?? "unknown"),
      "rival=" + rival.name,
      "location=" + location.name,
    ],
  };
}
