import type {
  RealityEdge,
  RealityEvent,
  RealityNode,
} from "../contracts.js";
import { RealityGraph } from "../reality-graph.js";
import type { WakeItem } from "./causal-wake.js";
import { activeTopology, buildAdjacency } from "./topology.js";

export interface HydrationRequest {
  maxRelationshipDepth?: number;
  maxContextNodes?: number;
}

export interface HydrationEventRef {
  eventId: string;
  occurredAt: string;
  recordedAt: string;
  sourceType: RealityEvent["provenance"]["sourceType"];
  sourceId: string;
  directlyImpactedNodeIds: readonly string[];
}

export interface HydrationPacket {
  nodeId: string;
  eventCount: number;
  node: RealityNode;
  contextNodes: readonly RealityNode[];
  contextEdges: readonly RealityEdge[];
  sourceEvents: readonly HydrationEventRef[];
  skippedEventCount: number;
}

function directlyImpactedNodeIds(
  graph: RealityGraph,
  event: RealityEvent
): string[] {
  const mutation = event.mutation;

  switch (mutation.type) {
    case "upsert_node":
      return [mutation.node.id];
    case "upsert_edge":
      return [mutation.edge.from, mutation.edge.to];
    case "supersede_node":
      return [mutation.nodeId, mutation.byNodeId];
    case "supersede_edge": {
      const current = graph.edge(mutation.edgeId);
      const replacement = graph.edge(mutation.byEdgeId);
      return [
        ...(current ? [current.from, current.to] : []),
        ...(replacement ? [replacement.from, replacement.to] : []),
      ];
    }
  }
}

function contextNodeIds(
  graph: RealityGraph,
  rootNodeId: string,
  maxDepth: number,
  maxContextNodes: number
): string[] {
  if (maxContextNodes === 0) return [];

  const topology = activeTopology(graph);
  const active = new Set(topology.nodeIds);
  if (!active.has(rootNodeId)) {
    throw new Error(`Cannot hydrate inactive node: ${rootNodeId}`);
  }

  const adjacency = buildAdjacency(topology);
  const queue: Array<{ nodeId: string; depth: number }> = [
    { nodeId: rootNodeId, depth: 0 },
  ];
  const visited = new Set<string>([rootNodeId]);
  const selected: string[] = [];

  while (queue.length > 0 && selected.length < maxContextNodes) {
    const current = queue.shift()!;
    if (current.depth >= maxDepth) continue;

    for (const neighbour of adjacency.get(current.nodeId) ?? []) {
      if (visited.has(neighbour)) continue;
      visited.add(neighbour);

      if (neighbour !== rootNodeId) {
        selected.push(neighbour);
        if (selected.length >= maxContextNodes) break;
      }

      queue.push({
        nodeId: neighbour,
        depth: current.depth + 1,
      });
    }
  }

  return selected;
}

/**
 * Build the smallest continuity packet needed to resume a deferred node.
 *
 * Hydration is read-only. It does not replay skipped history, emit events,
 * mutate canon, or create a second state store.
 */
export function buildHydrationPacket(
  graph: RealityGraph,
  wakeItem: WakeItem,
  request: HydrationRequest = {}
): HydrationPacket {
  const snapshot = graph.snapshot();
  const node = graph.node(wakeItem.nodeId);

  if (!node || node.status === "superseded") {
    throw new Error(`Cannot hydrate inactive node: ${wakeItem.nodeId}`);
  }

  const maxDepth = request.maxRelationshipDepth ?? 1;
  if (!Number.isInteger(maxDepth) || maxDepth < 0) {
    throw new Error("Hydration relationship depth must be a non-negative integer");
  }

  const maxContextNodes = request.maxContextNodes ?? 8;
  if (!Number.isInteger(maxContextNodes) || maxContextNodes < 0) {
    throw new Error("Hydration context budget must be a non-negative integer");
  }

  const contextIds = contextNodeIds(
    graph,
    wakeItem.nodeId,
    maxDepth,
    maxContextNodes
  );

  const contextSet = new Set([wakeItem.nodeId, ...contextIds]);
  const active = activeTopology(graph);

  const contextNodes = contextIds
    .map(id => graph.node(id))
    .filter((candidate): candidate is RealityNode => Boolean(candidate))
    .map(candidate => structuredClone(candidate));

  const contextEdges = active.edges
    .filter(edge => contextSet.has(edge.from) && contextSet.has(edge.to))
    .map(edge => structuredClone(edge));

  const sourceEventIds = new Set(wakeItem.sourceEventIds);
  const sourceEvents = graph.events()
    .filter(event => sourceEventIds.has(event.id))
    .map(event => ({
      eventId: event.id,
      occurredAt: event.occurredAt,
      recordedAt: event.recordedAt,
      sourceType: event.provenance.sourceType,
      sourceId: event.provenance.sourceId,
      directlyImpactedNodeIds: directlyImpactedNodeIds(graph, event),
    }))
    .sort((a, b) =>
      a.occurredAt.localeCompare(b.occurredAt) ||
      a.eventId.localeCompare(b.eventId)
    );

  if (sourceEvents.length !== sourceEventIds.size) {
    const found = new Set(sourceEvents.map(event => event.eventId));
    const missing = [...sourceEventIds].filter(id => !found.has(id));
    throw new Error(
      `Hydration wake references missing source events: ${missing.join(", ")}`
    );
  }

  return {
    nodeId: wakeItem.nodeId,
    eventCount: snapshot.eventCount,
    node: structuredClone(node),
    contextNodes,
    contextEdges,
    sourceEvents,
    skippedEventCount: snapshot.eventCount - sourceEvents.length,
  };
}
