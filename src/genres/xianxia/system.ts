import type { XianxiaAgencySession } from "./agency.js";
import type { XianxiaCommittedTurn } from "./turn.js";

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
  turn: XianxiaCommittedTurn,
  profile: XianxiaSystemProfile
): XianxiaSystemProjection {
  if (profile.archetype === "silent") {
    return { profile, notices: [] };
  }

  const actor = session.graph.node(session.ids.protagonistId);
  const notices: XianxiaSystemNotice[] = [];

  if (actor && profile.capabilities.includes("status")) {
    notices.push({
      id: `system:${profile.id}:${turn.packet.intentId}:status`,
      title: "STATUS",
      body: [
        `Qi: ${String(actor.attributes.qi ?? "unknown")}`,
        `Realm: ${String(actor.attributes.realm ?? "unknown")}`,
        `Standing: ${String(actor.attributes.standing ?? "unknown")}`,
      ].join(" · "),
      capability: "status",
      confidence: 1,
      sourceEventIds: [...turn.packet.sourceEventIds],
    });
  }

  if (profile.capabilities.includes("warning")) {
    for (const signal of turn.packet.narrativeSignals.filter(signal => signal.kind === "tension")) {
      notices.push({
        id: `system:${profile.id}:${signal.id}:warning`,
        title: profile.archetype === "merchant" ? "CUSTOMER ADVISORY" : "WARNING",
        body: signal.text,
        capability: "warning",
        confidence: profile.reliability === "fallible" ? 0.62 : 0.9,
        sourceEventIds: [...turn.packet.sourceEventIds],
      });
    }
  }

  if (profile.capabilities.includes("observation")) {
    const continuity = turn.packet.narrativeSignals.filter(signal => signal.kind === "continuity");
    for (const signal of continuity) {
      notices.push({
        id: `system:${profile.id}:${signal.id}:observation`,
        title: "OBSERVATION",
        body: signal.text,
        capability: "observation",
        confidence: profile.reliability === "fallible" ? 0.55 : 0.85,
        sourceEventIds: [...turn.packet.sourceEventIds],
      });
    }
  }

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
