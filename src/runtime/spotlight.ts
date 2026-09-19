import { RealityGraph } from "../reality-graph.js";
import { activeTopology, buildAdjacency } from "./topology.js";

export interface SpotlightRequest {
  maxVisibleNodes: number;
  anchorNodeIds: readonly string[];
  requiredNodeIds?: readonly string[];
  maxRelationshipDepth?: number;
}

export interface SpotlightProjection {
  eventCount: number;
  capacity: number;
  anchorNodeIds: readonly string[];
  visibleNodeIds: readonly string[];
  offscreenNodeIds: readonly string[];
  visibleEdgeIds: readonly string[];
  hiddenNodeCount: number;
}

function dedupe(ids: readonly string[]): string[] {
  return [...new Set(ids)];
}

export function projectSpotlight(
  graph: RealityGraph,
  request: SpotlightRequest
): SpotlightProjection {
  if (!Number.isInteger(request.maxVisibleNodes) || request.maxVisibleNodes <= 0) {
    throw new Error("Spotlight capacity must be a positive integer");
  }

  const maxDepth = request.maxRelationshipDepth ?? Number.MAX_SAFE_INTEGER;
  if (!Number.isInteger(maxDepth) || maxDepth < 0) {
    throw new Error("Spotlight relationship depth must be a non-negative integer");
  }

  const topology = activeTopology(graph);
  const known = new Set(topology.nodeIds);
  const anchors = dedupe(request.anchorNodeIds);
  const required = dedupe([...anchors, ...(request.requiredNodeIds ?? [])]);

  for (const id of required) {
    if (!known.has(id)) {
      throw new Error(`Unknown spotlight node: ${id}`);
    }
  }

  if (required.length > request.maxVisibleNodes) {
    throw new Error(
      `Spotlight requires ${required.length} nodes but capacity is ${request.maxVisibleNodes}`
    );
  }

  const visible = new Set(required);
  const adjacency = buildAdjacency(topology);

  if (anchors.length === 0) {
    for (const nodeId of topology.nodeIds) {
      if (visible.size >= request.maxVisibleNodes) break;
      visible.add(nodeId);
    }
  } else {
    const queue = anchors.map(nodeId => ({ nodeId, depth: 0 }));
    const visited = new Set(anchors);

    while (queue.length > 0 && visible.size < request.maxVisibleNodes) {
      const current = queue.shift()!;
      if (current.depth >= maxDepth) continue;

      for (const neighbourId of adjacency.get(current.nodeId) ?? []) {
        if (!visited.has(neighbourId)) {
          visited.add(neighbourId);
          queue.push({ nodeId: neighbourId, depth: current.depth + 1 });
        }

        if (visible.size < request.maxVisibleNodes) {
          visible.add(neighbourId);
        }
      }
    }
  }

  const visibleNodeIds = [...visible];
  const offscreenNodeIds = topology.nodeIds.filter(id => !visible.has(id));
  const visibleEdgeIds = topology.edges
    .filter(edge => visible.has(edge.from) && visible.has(edge.to))
    .map(edge => edge.id)
    .sort();

  return {
    eventCount: topology.eventCount,
    capacity: request.maxVisibleNodes,
    anchorNodeIds: anchors,
    visibleNodeIds,
    offscreenNodeIds,
    visibleEdgeIds,
    hiddenNodeCount: offscreenNodeIds.length,
  };
}
