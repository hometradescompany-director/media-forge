import type { RealityEvent, RealityNode } from "../../contracts.js";
import { RealityGraph } from "../../reality-graph.js";
import {
  evaluateRealityProposal,
  type ConsequenceRule,
  type RealityEvaluation,
} from "../../runtime/evaluation.js";

export type XianxiaChoice = "force" | "guile" | "restraint";

export interface XianxiaAgencyIds {
  protagonistId: string;
  rivalId: string;
  sectId: string;
  locationId: string;
}

export interface XianxiaAgencySession {
  graph: RealityGraph;
  worldId: string;
  ids: XianxiaAgencyIds;
}

export interface XianxiaChoiceProposal {
  choice: XianxiaChoice;
  sceneId: string;
  proposalEvent: RealityEvent;
  evaluation: RealityEvaluation;
}

export interface XianxiaChronicleBeat {
  worldId: string;
  sceneId: string;
  choice: XianxiaChoice;
  title: string;
  prose: string;
  continuityAnchors: readonly string[];
}

function numberAttr(node: RealityNode, key: string): number {
  const value = node.attributes[key];
  return typeof value === "number" ? value : 0;
}

function bounded(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(maximum, value));
}

function seedEvent(
  worldId: string,
  node: RealityNode,
  id: string
): RealityEvent {
  return {
    id,
    worldId,
    occurredAt: "2026-09-20T00:00:00Z",
    recordedAt: "2026-09-20T00:00:00Z",
    provenance: { sourceType: "human", sourceId: "xianxia:seed" },
    mutation: { type: "upsert_node", node },
  };
}

export function createXianxiaAgencySession(
  worldId = "world:xianxia-agency"
): XianxiaAgencySession {
  const graph = new RealityGraph();
  const ids: XianxiaAgencyIds = {
    protagonistId: "character:lin-jian",
    rivalId: "character:wei-rong",
    sectId: "faction:azure-cloud",
    locationId: "location:jade-bell-courtyard",
  };

  graph.append(seedEvent(worldId, {
    id: worldId,
    kind: "world",
    name: "Xianxia Agency World",
    status: "canonical",
    attributes: {},
    version: 1,
  }, "event:seed:world"));

  graph.append(seedEvent(worldId, {
    id: ids.protagonistId,
    kind: "character",
    name: "Lin Jian",
    status: "canonical",
    attributes: {
      qi: 3,
      standing: 0,
      secrecy: 5,
      awareness: 3,
      lifeState: "alive",
      cultivationIntegrity: 100,
      realm: "Body Tempering",
      path: "Unwritten",
    },
    version: 1,
  }, "event:seed:protagonist"));

  graph.append(seedEvent(worldId, {
    id: ids.rivalId,
    kind: "character",
    name: "Wei Rong",
    status: "canonical",
    attributes: {
      qi: 4,
      standing: 2,
      secrecy: 3,
      awareness: 3,
      lifeState: "alive",
      cultivationIntegrity: 100,
      cultivationState: "intact",
      realm: "Body Tempering",
    },
    version: 1,
  }, "event:seed:rival"));

  graph.append(seedEvent(worldId, {
    id: ids.sectId,
    kind: "faction",
    name: "Azure Cloud Sect",
    status: "canonical",
    attributes: { doctrine: "Strength remains answerable to consequence." },
    version: 1,
  }, "event:seed:sect"));

  graph.append(seedEvent(worldId, {
    id: ids.locationId,
    kind: "location",
    name: "Jade Bell Courtyard",
    status: "canonical",
    attributes: { danger: 2, witnesses: "disciples", witnessPressure: 2 },
    version: 1,
  }, "event:seed:location"));

  return { graph, worldId, ids };
}

class XianxiaChoiceRule implements ConsequenceRule {
  readonly id = "xianxia.choice/v2";

  constructor(private readonly protagonistId: string) {}

  derive(context: Parameters<ConsequenceRule["derive"]>[0]) {
    const mutation = context.proposalEvent.mutation;
    if (mutation.type !== "upsert_node" || mutation.node.kind !== "event") {
      return [];
    }

    const choice = mutation.node.attributes.choice;
    if (choice !== "force" && choice !== "guile" && choice !== "restraint") {
      return [];
    }

    const protagonist = context.graph.node(this.protagonistId);
    if (!protagonist) {
      throw new Error("Xianxia protagonist is absent from Reality Graph");
    }

    const qi = numberAttr(protagonist, "qi");
    const standing = numberAttr(protagonist, "standing");
    const secrecy = numberAttr(protagonist, "secrecy");

    const deltas: Record<XianxiaChoice, readonly [number, number, number]> = {
      force: [2, 2, -2],
      guile: [1, 1, 2],
      restraint: [1, -1, 1],
    };

    const [qiDelta, standingDelta, secrecyDelta] = deltas[choice];

    return [{
      id: "consequence:" + choice,
      rationale: "Agency choice changes cultivation, standing, and secrecy.",
      mutation: {
        type: "upsert_node" as const,
        node: {
          ...protagonist,
          status: "canonical" as const,
          attributes: {
            ...protagonist.attributes,
            qi: Math.max(0, qi + qiDelta),
            standing: bounded(standing + standingDelta, -10, 10),
            secrecy: bounded(secrecy + secrecyDelta, 0, 10),
            lastAgencyChoice: choice,
          },
          version: protagonist.version + 1,
        },
      },
      evidence: {
        choice,
        before: { qi, standing, secrecy },
        deltas: { qi: qiDelta, standing: standingDelta, secrecy: secrecyDelta },
      },
    }];
  }
}

export function proposeXianxiaChoice(
  session: XianxiaAgencySession,
  sceneId: string,
  choice: XianxiaChoice,
  proposedBy: string,
  at = "2026-09-20T00:00:00Z"
): XianxiaChoiceProposal {
  const proposalEvent: RealityEvent = {
    id: `event:xianxia-proposal:${sceneId}:${choice}:${session.graph.events().length}`,
    worldId: session.worldId,
    occurredAt: at,
    recordedAt: at,
    provenance: { sourceType: "human", sourceId: proposedBy, actorId: proposedBy },
    mutation: {
      type: "upsert_node",
      node: {
        id: `event-node:xianxia:${sceneId}:${choice}:${session.graph.events().length}`,
        kind: "event",
        name: `Xianxia choice: ${choice}`,
        status: "candidate",
        attributes: {
          sceneId,
          choice,
          protagonistId: session.ids.protagonistId,
          proposedBy,
        },
        version: 1,
      },
    },
  };

  const evaluation = evaluateRealityProposal(
    session.graph,
    proposalEvent,
    [new XianxiaChoiceRule(session.ids.protagonistId)]
  );

  return { choice, sceneId, proposalEvent, evaluation };
}

export function commitXianxiaChoice(
  session: XianxiaAgencySession,
  proposal: XianxiaChoiceProposal,
  committedBy: string,
  at = "2026-09-20T00:00:00Z"
): XianxiaChronicleBeat {
  if (proposal.evaluation.conflicts.length > 0) {
    throw new Error("Cannot commit a Xianxia choice with unresolved conflicts");
  }
  if (!committedBy.trim()) {
    throw new Error("Xianxia canon commit requires a human committer");
  }

  const candidate = proposal.proposalEvent.mutation;
  if (candidate.type !== "upsert_node") {
    throw new Error("Xianxia proposal must be represented by an event node");
  }

  session.graph.append({
    ...proposal.proposalEvent,
    id: proposal.proposalEvent.id.replace("proposal", "commit"),
    occurredAt: at,
    recordedAt: at,
    provenance: { sourceType: "human", sourceId: committedBy, actorId: committedBy },
    mutation: {
      type: "upsert_node",
      node: { ...candidate.node, status: "canonical" },
    },
  });

  for (const [index, derivation] of proposal.evaluation.derived.entries()) {
    session.graph.append({
      id: `event:xianxia-derived:${proposal.sceneId}:${index}:${session.graph.events().length}`,
      worldId: session.worldId,
      occurredAt: at,
      recordedAt: at,
      provenance: { sourceType: "system", sourceId: derivation.id, actorId: committedBy },
      mutation: derivation.mutation,
    });
  }

  return projectXianxiaChronicle(session, proposal.sceneId, proposal.choice);
}

export function projectXianxiaChronicle(
  session: XianxiaAgencySession,
  sceneId: string,
  choice: XianxiaChoice
): XianxiaChronicleBeat {
  const protagonist = session.graph.node(session.ids.protagonistId);
  const rival = session.graph.node(session.ids.rivalId);
  const location = session.graph.node(session.ids.locationId);

  if (!protagonist || !rival || !location) {
    throw new Error("Xianxia chronicle requires seeded agency nodes");
  }

  const qi = numberAttr(protagonist, "qi");
  const standing = numberAttr(protagonist, "standing");
  const secrecy = numberAttr(protagonist, "secrecy");

  const prose: Record<XianxiaChoice, string> = {
    force: `${protagonist.name} answered ${rival.name} openly in the ${location.name}, trading secrecy for visible strength.`,
    guile: `${protagonist.name} let ${rival.name} believe the obvious story in the ${location.name}, advancing while keeping the deeper path obscured.`,
    restraint: `${protagonist.name} refused the easy escalation before ${rival.name} in the ${location.name}, preserving room for a later move.`,
  };

  return {
    worldId: session.worldId,
    sceneId,
    choice,
    title: "Jade Bell Choice: " + choice,
    prose: prose[choice],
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
