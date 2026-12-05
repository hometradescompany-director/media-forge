import type { RealityEvent, RealityNodeKind, RealityEdgeKind, TruthStatus, ProvenanceRef } from "../contracts.js";
import { RealityGraph } from "../reality-graph.js";

export function replayRealityEvents(
  events: readonly RealityEvent[]
): RealityGraph {
  const graph = new RealityGraph();

  for (const event of events) {
    graph.append(event);
  }

  return graph;
}

export function serializeRealityEvents(
  events: readonly RealityEvent[]
): string {
  return JSON.stringify(events);
}

export function parseRealityEvents(serialized: string): RealityEvent[] {
  const parsed: unknown = JSON.parse(serialized);

  if (!Array.isArray(parsed)) {
    throw new Error("Reality event log must deserialize to an array");
  }

  return parsed.map((event: unknown, index): RealityEvent => {
    if (!isRealityEvent(event)) {
      throw new Error(`Invalid reality event at index ${index}: malformed event envelope or mutation`);
    }
    return event;
  });
}

const nodeKinds: readonly RealityNodeKind[] = [
  "world", "character", "location", "faction", "object", "rule", "event",
  "scene", "shot", "asset", "endeavour", "capability",
];
const edgeKinds: readonly RealityEdgeKind[] = [
  "contains", "located_in", "member_of", "causes", "precedes", "contradicts",
  "resolves", "appears_in", "represented_by", "depends_on", "pursues", "supports",
];
const statuses: readonly TruthStatus[] = [
  "canonical", "candidate", "observed", "generated", "superseded",
];
const sources: readonly ProvenanceRef["sourceType"][] = [
  "human", "model", "import", "capture", "production", "system",
];

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function nonempty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}
function member(values: readonly string[], value: unknown): boolean {
  return typeof value === "string" && values.includes(value);
}
function isRealityEvent(value: unknown): value is RealityEvent {
  if (!record(value) || !nonempty(value.id) || !nonempty(value.worldId) ||
      !nonempty(value.occurredAt) || !nonempty(value.recordedAt) ||
      !record(value.provenance) || !member(sources, value.provenance.sourceType) ||
      !nonempty(value.provenance.sourceId) ||
      (value.provenance.actorId !== undefined && !nonempty(value.provenance.actorId)) ||
      !record(value.mutation)) return false;

  const mutation = value.mutation;
  switch (mutation.type) {
    case "upsert_node": {
      const node = mutation.node;
      return record(node) && nonempty(node.id) && member(nodeKinds, node.kind) &&
        typeof node.name === "string" && member(statuses, node.status) &&
        record(node.attributes) && typeof node.version === "number" &&
        Number.isSafeInteger(node.version) && node.version >= 0;
    }
    case "upsert_edge": {
      const edge = mutation.edge;
      return record(edge) && nonempty(edge.id) && member(edgeKinds, edge.kind) &&
        nonempty(edge.from) && nonempty(edge.to) && member(statuses, edge.status) &&
        (edge.attributes === undefined || record(edge.attributes));
    }
    case "supersede_node":
      return nonempty(mutation.nodeId) && nonempty(mutation.byNodeId);
    case "supersede_edge":
      return nonempty(mutation.edgeId) && nonempty(mutation.byEdgeId);
    default:
      return false;
  }
}
