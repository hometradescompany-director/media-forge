import { replayRealityEvents } from "../../runtime/replay.js";
import type { XianxiaAgencySession } from "./agency.js";
import type { XianxiaCommittedTurn, XianxiaOpenIntent, XianxiaRenderPacket } from "./turn.js";

export type XianxiaProjectionTurn = XianxiaCommittedTurn | XianxiaOpenIntent;

export function projectionStanding(turn: XianxiaProjectionTurn): "committed" | "deferred" {
  return "endeavourEventId" in turn.receipt ? "deferred" : "committed";
}

/** Resolve the historical turn frontier, not the live graph's latest state. */
export function projectionFrontier(session: XianxiaAgencySession, turn: XianxiaProjectionTurn) {
  const receipt = turn.receipt;
  const ids = "endeavourEventId" in receipt
    ? [receipt.intentEventId, receipt.endeavourEventId, receipt.pursuitEventId]
    : [receipt.intentEventId, ...receipt.effectEventIds];
  const events = session.graph.events();
  const start = events.findIndex(event => event.id === receipt.intentEventId);
  const span = events.slice(start, start + ids.length);
  if (start < 0 || new Set(ids).size !== ids.length ||
      ids.length !== turn.packet.sourceEventIds.length ||
      ids.some((id, index) => id !== turn.packet.sourceEventIds[index] ||
        id !== span[index]?.id || span[index]?.worldId !== session.worldId)) {
    throw new Error("Projection receipt does not match contiguous canonical history");
  }
  const first = span[0]?.mutation;
  if (!first || first.type !== "upsert_node" || first.node.kind !== "event" ||
      first.node.status !== "canonical" || first.node.id !== "intent:" + turn.packet.intentId ||
      first.node.attributes.sceneId !== turn.packet.sceneId ||
      first.node.attributes.actorId !== session.ids.protagonistId ||
      (projectionStanding(turn) === "deferred") !== (first.node.attributes.resolutionStatus === "deferred")) {
    throw new Error("Projection receipt does not identify the committed scene and actor");
  }
  // A caller cannot truncate or extend the contiguous effect span.
  const prefix = projectionStanding(turn) === "deferred" ? "event:open-intent:" : "event:intent:";
  if (receipt.intentEventId !== prefix + turn.packet.intentId + ":" + start) {
    throw new Error("Projection receipt does not identify a canonical intent event");
  }
  if ("endeavourEventId" in receipt) {
    if (receipt.endeavourEventId !== "event:open-endeavour:" + turn.packet.intentId + ":" + (start + 1) ||
        receipt.pursuitEventId !== "event:open-pursuit:" + turn.packet.intentId + ":" + (start + 2) ||
        receipt.endeavourNodeId !== "endeavour:" + turn.packet.intentId) {
      throw new Error("Projection receipt does not match the deferred endeavour");
    }
  } else {
    const effectPrefix = "event:intent-effect:" + turn.packet.intentId + ":";
    if (receipt.effectEventIds.some(id => !id.startsWith(effectPrefix)) ||
        events[start + ids.length]?.id.startsWith(effectPrefix)) {
      throw new Error("Projection receipt does not match the full committed effect span");
    }
  }
  return { graph: replayRealityEvents(events.slice(0, start + ids.length)), sourceEventIds: ids };
}

/** No visibility classifier exists yet: fail closed on raw facts, directives and signals. */
export function boundedNarratorPacket(turn: XianxiaProjectionTurn): XianxiaRenderPacket {
  return {
    intentId: turn.packet.intentId,
    sceneId: turn.packet.sceneId,
    immutableFacts: ["Resolution status: " + projectionStanding(turn)],
    narrativeSignals: [],
    authorDirectives: [],
    continuityAnchors: [],
    continuation: { mode: "hold" },
    sourceEventIds: [],
  };
}
