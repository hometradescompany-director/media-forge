import type { XianxiaAgencySession } from "./agency.js";
import { createXianxiaAgencySession } from "./agency.js";
import {
  parseRealityEvents,
  replayRealityEvents,
  serializeRealityEvents,
} from "../../runtime/replay.js";

export function serializeXianxiaAgencySession(
  session: XianxiaAgencySession
): string {
  return serializeRealityEvents(session.graph.events());
}

export function restoreXianxiaAgencySession(
  serialized: string
): XianxiaAgencySession {
  const events = parseRealityEvents(serialized);
  if (events.length === 0) {
    throw new Error("Xianxia save contains no reality events");
  }

  const worldId = events[0]?.worldId;
  if (!worldId) {
    throw new Error("Xianxia save has no world identity");
  }
  if (events.some(event => event.worldId !== worldId)) {
    throw new Error("Xianxia save mixes multiple world identities");
  }

  const seeded = createXianxiaAgencySession(worldId);
  const graph = replayRealityEvents(events);
  const required = [
    worldId,
    seeded.ids.protagonistId,
    seeded.ids.rivalId,
    seeded.ids.sectId,
    seeded.ids.locationId,
  ];

  for (const id of required) {
    if (!graph.node(id)) {
      throw new Error("Xianxia save is missing required canonical node: " + id);
    }
  }

  return {
    graph,
    worldId,
    ids: seeded.ids,
  };
}
