import type { IntentFrame, SemanticAtom } from "../../intent/frame.js";
import {
  commitIntentResolution,
  resolveIntent,
  type IntentCommitReceipt,
  type NarrativeSignal,
  type WorldResolution,
} from "../../runtime/intent-resolution.js";
import { preserveOpenIntent, type OpenIntentReceipt } from "../../runtime/open-intent.js";\nimport type { XianxiaAgencySession } from "./agency.js";
import { xianxiaIntentRules } from "./resolver.js";

export interface XianxiaTurnProposal {
  intent: IntentFrame;
  resolution: WorldResolution;
}

export interface XianxiaRenderPacket {
  intentId: string;
  sceneId: string;
  immutableFacts: readonly string[];
  narrativeSignals: readonly NarrativeSignal[];
  authorDirectives: readonly SemanticAtom[];
  continuityAnchors: readonly string[];
  continuation: IntentFrame["continuation"];
  sourceEventIds: readonly string[];
}

export interface XianxiaCommittedTurn {
  receipt: IntentCommitReceipt;
  packet: XianxiaRenderPacket;
}

export interface XianxiaOpenIntent {
  receipt: OpenIntentReceipt;
  packet: XianxiaRenderPacket;
}

export interface XianxiaNarrativeRenderer {
  render(packet: XianxiaRenderPacket): Promise<string>;
}

function value(nodeValue: unknown, fallback: string): string {
  if (
    typeof nodeValue === "string" ||
    typeof nodeValue === "number" ||
    typeof nodeValue === "boolean"
  ) {
    return String(nodeValue);
  }

  return fallback;
}

export function proposeXianxiaTurn(
  session: XianxiaAgencySession,
  intent: IntentFrame
): XianxiaTurnProposal {
  if (intent.worldId !== session.worldId) {
    throw new Error("Xianxia intent belongs to a different world");
  }

  const resolution = resolveIntent(
    session.graph,
    intent,
    xianxiaIntentRules()
  );

  return { intent, resolution };
}

export function projectXianxiaRenderPacket(
  session: XianxiaAgencySession,
  proposal: XianxiaTurnProposal,
  sourceEventIds: readonly string[]
): XianxiaRenderPacket {
  const actor = session.graph.node(proposal.intent.actorId);
  const opponentId = proposal.intent.targets.find(
    target => target.role === "opponent" || target.role === "target"
  )?.id;
  const opponent = opponentId ? session.graph.node(opponentId) : undefined;

  const immutableFacts: string[] = [];
  const continuityAnchors: string[] = [];

  if (actor) {
    immutableFacts.push(
      `${actor.name}: qi=${value(actor.attributes.qi, "unknown")}, realm=${value(actor.attributes.realm, "unknown")}, exposure=${value(actor.attributes.exposure, "unknown")}`
    );
    continuityAnchors.push(
      `actor:${actor.id}:v${actor.version}`,
      `actor-standing=${value(actor.attributes.standing, "unknown")}`
    );
  }

  if (opponent) {
    immutableFacts.push(
      `${opponent.name}: lifeState=${value(opponent.attributes.lifeState, "alive")}, cultivationState=${value(opponent.attributes.cultivationState, "intact")}, combatState=${value(opponent.attributes.combatState, "active")}`
    );
    continuityAnchors.push(
      `target:${opponent.id}:v${opponent.version}`,
      `target-life=${value(opponent.attributes.lifeState, "alive")}`,
      `target-cultivation=${value(opponent.attributes.cultivationState, "intact")}`
    );
  }

  immutableFacts.push(
    `Resolution status: ${proposal.resolution.status}`,
    `Achieved goals: ${proposal.resolution.achievedGoalIds.join(", ") || "none"}`,
    `Unachieved goals: ${proposal.resolution.failedGoalIds.join(", ") || "none"}`
  );

  return {
    intentId: proposal.intent.id,
    sceneId: proposal.intent.sceneId,
    immutableFacts,
    narrativeSignals: proposal.resolution.signals,
    authorDirectives: proposal.intent.directives,
    continuityAnchors,
    continuation: proposal.intent.continuation,
    sourceEventIds: [...sourceEventIds],
  };
}

export function commitXianxiaTurn(
  session: XianxiaAgencySession,
  proposal: XianxiaTurnProposal,
  committedBy: string,
  at = "2026-09-20T00:00:00Z"
): XianxiaCommittedTurn {
  const receipt = commitIntentResolution(
    session.graph,
    proposal.intent,
    proposal.resolution,
    committedBy,
    at
  );

  return {
    receipt,
    packet: projectXianxiaRenderPacket(
      session,
      proposal,
      [receipt.intentEventId, ...receipt.effectEventIds]
    ),
  };
}

export function commitXianxiaOpenIntent(
  session: XianxiaAgencySession,
  proposal: XianxiaTurnProposal,
  committedBy: string,
  at = "2026-09-20T00:00:00Z"
): XianxiaOpenIntent {
  const receipt = preserveOpenIntent(
    session.graph,
    proposal.intent,
    proposal.resolution,
    committedBy,
    at
  );

  return {
    receipt,
    packet: projectXianxiaRenderPacket(
      session,
      proposal,
      [receipt.intentEventId, receipt.endeavourEventId, receipt.pursuitEventId]
    ),
  };
}

export async function renderCommittedXianxiaTurn(
  turn: XianxiaCommittedTurn | XianxiaOpenIntent,
  renderer: XianxiaNarrativeRenderer
): Promise<string> {
  return renderer.render(turn.packet);
}
