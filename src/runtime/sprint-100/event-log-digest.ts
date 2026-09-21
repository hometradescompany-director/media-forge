import { createHash } from "node:crypto";
import type { RealityEvent } from "../../contracts.js";
import { RealityGraph } from "../../reality-graph.js";

export interface EventLogDigestProjection {
  feature: "event-log-digest";
  eventCount: number;
  orderedEventIds: readonly string[];
  digest: string;
  algorithm: "sha256";
}

function stableEvent(event: RealityEvent): object {
  return {
    id: event.id,
    worldId: event.worldId,
    occurredAt: event.occurredAt,
    recordedAt: event.recordedAt,
    provenance: {
      sourceType: event.provenance.sourceType,
      sourceId: event.provenance.sourceId,
      actorId: event.provenance.actorId ?? null,
    },
    mutation: event.mutation,
  };
}

export function projectEventLogDigest(graph: RealityGraph): EventLogDigestProjection {
  const events = [...graph.events()];
  const payload = JSON.stringify(events.map(stableEvent));
  return {
    feature: "event-log-digest",
    eventCount: events.length,
    orderedEventIds: events.map(event => event.id),
    digest: createHash("sha256").update(payload).digest("hex"),
    algorithm: "sha256",
  };
}
