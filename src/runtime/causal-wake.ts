import type { RealityEvent } from "../contracts.js";
import { RealityGraph } from "../reality-graph.js";
import type { SpotlightProjection } from "./spotlight.js";
import { activeTopology, buildAdjacency } from "./topology.js";

export type WakeReason =
  | "direct-reality-event"
  | "relationship-neighbour";

export interface CausalWakeRequest {
  sinceEventIndexExclusive: number;
  maxRelationshipDepth?: number;
  maxWakeNodes: number;
}

export interface WakeItem {
  nodeId: string;
  reason: WakeReason;
  distanceFromChange: number;
  sourceEventIds: readonly string[];
}

export interface CausalWakePlan {
  eventCount: number;
  sinceEventIndexExclusive: number;
  wakeItems: readonly WakeItem[];
  wakeNodeIds: readonly string[];
  sleepingNodeIds: readonly string[];
  foregroundImpactNodeIds: readonly string[];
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

export function deriveCausalWake(
  graph: RealityGraph,
  spotlight: SpotlightProjection,
  request: CausalWakeRequest
): CausalWakePlan {
  const events = graph.events();

  if (spotlight.eventCount !== events.length) {
    throw new Error("Spotlight projection is stale relative to Reality Graph");
  }

  if (
    !Number.isInteger(request.sinceEventIndexExclusive) ||
    request.sinceEventIndexExclusive < -1 ||
    request.sinceEventIndexExclusive >= events.length
  ) {
    throw new Error("Wake event index must fall within available event history");
  }

  if (!Number.isInteger(request.maxWakeNodes) || request.maxWakeNodes < 0) {
    throw new Error("Wake budget must be a non-negative integer");
  }

  const maxDepth = request.maxRelationshipDepth ?? 1;
  if (!Number.isInteger(maxDepth) || maxDepth < 0) {
    throw new Error("Wake relationship depth must be a non-negative integer");
  }

  const topology = activeTopology(graph);
  const adjacency = buildAdjacency(topology);
  const active = new Set(topology.nodeIds);
  const foreground = new Set(spotlight.visibleNodeIds);
  const offscreen = new Set(spotlight.offscreenNodeIds);

  const bestDistance = new Map<string, number>();
  const sourceEvents = new Map<string, Set<string>>();
  const queue: Array<{ nodeId: string; distance: number }> = [];

  const changedEvents = events.slice(request.sinceEventIndexExclusive + 1);

  for (const event of changedEvents) {
    for (const nodeId of directlyImpactedNodeIds(graph, event)) {
      if (!active.has(nodeId)) continue;

      if (!bestDistance.has(nodeId)) {
        bestDistance.set(nodeId, 0);
        queue.push({ nodeId, distance: 0 });
      }

      const sources = sourceEvents.get(nodeId) ?? new Set<string>();
      sources.add(event.id);
      sourceEvents.set(nodeId, sources);
    }
  }

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current.distance >= maxDepth) continue;

    const inherited = sourceEvents.get(current.nodeId) ?? new Set<string>();

    for (const neighbour of adjacency.get(current.nodeId) ?? []) {
      const nextDistance = current.distance + 1;
      const prior = bestDistance.get(neighbour);

      const sources = sourceEvents.get(neighbour) ?? new Set<string>();
      for (const eventId of inherited) sources.add(eventId);
      sourceEvents.set(neighbour, sources);

      if (prior === undefined || nextDistance < prior) {
        bestDistance.set(neighbour, nextDistance);
        queue.push({ nodeId: neighbour, distance: nextDistance });
      }
    }
  }

  const foregroundImpactNodeIds = [...bestDistance.keys()]
    .filter(id => foreground.has(id))
    .sort();

  const candidates = [...bestDistance.entries()]
    .filter(([nodeId]) => offscreen.has(nodeId))
    .map(([nodeId, distanceFromChange]) => ({
      nodeId,
      distanceFromChange,
      reason: distanceFromChange === 0
        ? ("direct-reality-event" as const)
        : ("relationship-neighbour" as const),
      sourceEventIds: [...(sourceEvents.get(nodeId) ?? new Set<string>())].sort(),
    }))
    .sort((a, b) =>
      a.distanceFromChange - b.distanceFromChange ||
      a.nodeId.localeCompare(b.nodeId)
    );

  const wakeItems = candidates.slice(0, request.maxWakeNodes);
  const wakeNodeIds = wakeItems.map(item => item.nodeId);
  const waking = new Set(wakeNodeIds);

  return {
    eventCount: events.length,
    sinceEventIndexExclusive: request.sinceEventIndexExclusive,
    wakeItems,
    wakeNodeIds,
    sleepingNodeIds: spotlight.offscreenNodeIds.filter(id => !waking.has(id)),
    foregroundImpactNodeIds,
  };
}
