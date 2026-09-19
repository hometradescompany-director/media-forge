import type { RealityEdge } from "../contracts.js";
import { RealityGraph } from "../reality-graph.js";

export interface ActiveTopology {
  nodeIds: readonly string[];
  edges: readonly RealityEdge[];
  eventCount: number;
}

export function activeTopology(graph: RealityGraph): ActiveTopology {
  const snapshot = graph.snapshot();
  const activeNodes = snapshot.nodes.filter(node => node.status !== "superseded");
  const activeIds = new Set(activeNodes.map(node => node.id));
  const edges = snapshot.edges
    .filter(edge =>
      edge.status !== "superseded" &&
      activeIds.has(edge.from) &&
      activeIds.has(edge.to)
    )
    .sort((a, b) => a.id.localeCompare(b.id));

  return {
    nodeIds: activeNodes.map(node => node.id).sort(),
    edges,
    eventCount: snapshot.eventCount,
  };
}

export function buildAdjacency(
  topology: ActiveTopology
): ReadonlyMap<string, readonly string[]> {
  const adjacency = new Map<string, Set<string>>();

  for (const nodeId of topology.nodeIds) {
    adjacency.set(nodeId, new Set<string>());
  }

  for (const edge of topology.edges) {
    adjacency.get(edge.from)?.add(edge.to);
    adjacency.get(edge.to)?.add(edge.from);
  }

  return new Map(
    [...adjacency.entries()].map(([nodeId, neighbours]) => [
      nodeId,
      [...neighbours].sort(),
    ])
  );
}
