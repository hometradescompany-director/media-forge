import { PERSONHOOD_AXES, projectPersonhoodGenome } from "../../runtime/personhood-genome.js";
import { projectXianxiaKnowledge, knowledgeNarratorFacts } from "./knowledge.js";
import type { XianxiaAgencySession } from "./agency.js";
import { projectionFrontier, type XianxiaProjectionTurn } from "./projection-boundary.js";

export type XianxiaSystemArchetype =
  | "silent"
  | "heavenly-dao"
  | "merchant"
  | "ancestral"
  | "corrupted"
  | "sect-issued";

export type XianxiaSystemCapability =
  | "status"
  | "inventory"
  | "quest"
  | "warning"
  | "shop"
  | "skill"
  | "observation";

export interface XianxiaSystemProfile {
  id: string;
  name: string;
  archetype: XianxiaSystemArchetype;
  capabilities: readonly XianxiaSystemCapability[];
  reliability: "authoritative-self-state" | "bounded-observer" | "fallible";
  canMutateCanon: false;
}

export interface XianxiaSystemNotice {
  id: string;
  title: string;
  body: string;
  capability: XianxiaSystemCapability;
  confidence: number;
  sourceEventIds: readonly string[];
}

export interface XianxiaSystemProjection {
  profile: XianxiaSystemProfile;
  notices: readonly XianxiaSystemNotice[];
}

/**
 * Projects a diegetic System from committed reality.
 *
 * The System is an in-world interface/actor, never the Reality Graph's source
 * of truth. It may be incomplete, fallible, annoying, commercial, ancient, or
 * silent depending on the world profile.
 */
export function projectXianxiaSystem(
  session: XianxiaAgencySession,
  turn: XianxiaProjectionTurn,
  profile: XianxiaSystemProfile
): XianxiaSystemProjection {
  const frontier = projectionFrontier(session, turn);
  if (profile.canMutateCanon !== false) throw new Error("System cannot mutate canon");
  profile = structuredClone(profile);
  if (profile.archetype === "silent") {
    return { profile, notices: [] };
  }

  const actor = frontier.graph.node(session.ids.protagonistId);
  const notices: XianxiaSystemNotice[] = [];
  const actorEvent = [...frontier.graph.events()].reverse().find(event =>
    event.mutation.type === "upsert_node" && event.mutation.node.id === session.ids.protagonistId
  );

  if (actor && profile.capabilities.includes("status")) {
    const genome = projectPersonhoodGenome(frontier.graph, session.worldId, session.ids.protagonistId);
    const assessed = PERSONHOOD_AXES.some(axis => genome.axes[axis] !== null);
    const axisSources = PERSONHOOD_AXES.flatMap(axis => {
      const reading = genome.axes[axis];
      return reading ? [reading.assessmentEventId, ...reading.evidenceEventIds] : [];
    });
    notices.push({
      id: `system:${profile.id}:${turn.packet.intentId}:status`,
      title: "STATUS",
      body: [
        `Qi: ${String(actor.attributes.qi ?? "unknown")}`,
        `Realm: ${String(actor.attributes.realm ?? "unknown")}`,
        `Standing: ${String(actor.attributes.standing ?? "unknown")}`,
        ...(assessed ? PERSONHOOD_AXES.map(axis =>
          `${axis[0]!.toUpperCase()}${axis.slice(1)}: ${genome.axes[axis]?.level ?? "unassessed"}`
        ) : []),
      ].join(" · "),
      capability: "status",
      confidence: profile.reliability === "authoritative-self-state" ? 1 : profile.reliability === "fallible" ? 0.62 : 0.9,
      sourceEventIds: [...new Set([...(actorEvent ? [actorEvent.id] : []), ...frontier.sourceEventIds, ...axisSources])],
    });
  }

  // Only the explicit scene knowledge partition supplies observation notices.
  if (profile.capabilities.includes("observation")) {
    const knowledge = projectXianxiaKnowledge(session, turn);
    const bodies = knowledgeNarratorFacts(knowledge);
    for (const [index, fact] of knowledge.facts.entries()) {
      notices.push({
        id: `system:${profile.id}:${turn.packet.intentId}:observation:${index}`,
        title: "OBSERVATION",
        body: bodies[index]!,
        capability: "observation",
        confidence: profile.reliability === "fallible" ? 0.55 : 0.85,
        sourceEventIds: [fact.sourceEventId, fact.observationEventId],
      });
    }
  }
  // Raw warnings and unclassified narrative signals remain withheld.
  return { profile, notices };
}

export const HEAVENLY_DAO_SYSTEM: XianxiaSystemProfile = {
  id: "system:heavenly-dao",
  name: "Heavenly Dao System",
  archetype: "heavenly-dao",
  capabilities: ["status", "warning", "observation", "skill"],
  reliability: "bounded-observer",
  canMutateCanon: false,
};

export const MERCHANT_SYSTEM: XianxiaSystemProfile = {
  id: "system:merchant",
  name: "Fortune-Defying Entrepreneur System",
  archetype: "merchant",
  capabilities: ["status", "warning", "shop", "quest"],
  reliability: "fallible",
  canMutateCanon: false,
};

