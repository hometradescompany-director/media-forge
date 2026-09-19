import { RealityGraph } from "../reality-graph.js";
import type { SpotlightProjection } from "./spotlight.js";
import { activeTopology, buildAdjacency } from "./topology.js";

export type ContinuityWorkReason =
  | "explicit-priority"
  | "spotlight-neighbour"
  | "world-overflow";

export interface ContinuityBudgetRequest {
  maxBackgroundNodes: number;
  priorityNodeIds?: readonly string[];
  maxRelationshipDepth?: number;
}

export interface ContinuityWorkItem {
  nodeId: string;
  reason: ContinuityWorkReason;
  distanceFromSpotlight?: number;
}

export interface ContinuityWorkPlan {
  eventCount: number;
  foregroundNodeIds: readonly string[];
  backgroundWork: readonly ContinuityWorkItem[];
  deferredNodeIds: readonly string[];
  totalNodeCount: number;
}

function distancesFrom(
  graph: RealityGraph,
  sourceIds: readonly string[],
  maxDepth: number
): ReadonlyMap<string, number> {
  const topology = activeTopology(graph);
  const adjacency = buildAdjacency(topology);
  const distances = new Map<string, number>();
  const queue: string[] = [];

  for (const sourceId of sourceIds) {
    distances.set(sourceId, 0);
    queue.push(sourceId);
  }

  while (queue.length > 0) {
    const current = queue.shift()!;
    const distance = distances.get(current)!;
    if (distance >= maxDepth) continue;

    for (const neighbour of adjacency.get(current) ?? []) {
      if (distances.has(neighbour)) continue;
      distances.set(neighbour, distance + 1);
      queue.push(neighbour);
    }
  }

  return distances;
}

export function planContinuityWork(
  graph: RealityGraph,
  spotlight: SpotlightProjection,
  request: ContinuityBudgetRequest
): ContinuityWorkPlan {
  if (spotlight.eventCount !== graph.snapshot().eventCount) {
    throw new Error("Spotlight projection is stale relative to Reality Graph");
  }

  if (!Number.isInteger(request.maxBackgroundNodes) || request.maxBackgroundNodes < 0) {
    throw new Error("Background continuity budget must be a non-negative integer");
  }

  const maxDepth = request.maxRelationshipDepth ?? Number.MAX_SAFE_INTEGER;
  if (!Number.isInteger(maxDepth) || maxDepth < 0) {
    throw new Error("Continuity relationship depth must be a non-negative integer");
  }

  const topology = activeTopology(graph);
  const known = new Set(topology.nodeIds);
  const foreground = new Set(spotlight.visibleNodeIds);
  const priorities = [...new Set(request.priorityNodeIds ?? [])];

  for (const id of priorities) {
    if (!known.has(id)) throw new Error(`Unknown continuity priority node: ${id}`);
  }

  const prioritySet = new Set(priorities.filter(id => !foreground.has(id)));
  const distances = distancesFrom(graph, spotlight.visibleNodeIds, maxDepth);

  const candidates = spotlight.offscreenNodeIds.map(nodeId => {
    const distance = distances.get(nodeId);
    const isPriority = prioritySet.has(nodeId);
    const reason: ContinuityWorkReason = isPriority
      ? "explicit-priority"
      : distance !== undefined
        ? "spotlight-neighbour"
        : "world-overflow";

    return {
      nodeId,
      reason,
      distanceFromSpotlight: distance,
      rankPriority: isPriority ? 0 : 1,
      rankDistance: distance ?? Number.MAX_SAFE_INTEGER,
    };
  });

  candidates.sort((a, b) =>
    a.rankPriority - b.rankPriority ||
    a.rankDistance - b.rankDistance ||
    a.nodeId.localeCompare(b.nodeId)
  );

  const selected = candidates.slice(0, request.maxBackgroundNodes);
  const selectedIds = new Set(selected.map(item => item.nodeId));

  return {
    eventCount: topology.eventCount,
    foregroundNodeIds: [...spotlight.visibleNodeIds],
    backgroundWork: selected.map(item => ({
      nodeId: item.nodeId,
      reason: item.reason,
      ...(item.distanceFromSpotlight === undefined
        ? {}
        : { distanceFromSpotlight: item.distanceFromSpotlight }),
    })),
    deferredNodeIds: spotlight.offscreenNodeIds.filter(id => !selectedIds.has(id)),
    totalNodeCount: topology.nodeIds.length,
  };
}
