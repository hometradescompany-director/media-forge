import type {
  RealityEdge,
  RealityNode,
} from "../contracts.js";
import { RealityGraph } from "../reality-graph.js";
import type { SpotlightProjection } from "../runtime/spotlight.js";
import { activeTopology } from "../runtime/topology.js";
import { queryContradictions } from "../runtime/contradictions.js";

export interface ViewportNode {
  id: string;
  kind: RealityNode["kind"];
  name: string;
  status: RealityNode["status"];
  attributes: Readonly<Record<string, unknown>>;
  unresolvedContradictionCount: number;
}

export interface ViewportEdge {
  id: string;
  kind: RealityEdge["kind"];
  from: string;
  to: string;
  status: RealityEdge["status"];
  attributes?: Readonly<Record<string, unknown>>;
}

export interface WorldWeaverViewport {
  eventCount: number;
  capacity: number;
  visibleNodes: readonly ViewportNode[];
  visibleEdges: readonly ViewportEdge[];
  hiddenNodeCount: number;
  anchorNodeIds: readonly string[];
}

export function projectWorldWeaverViewport(
  graph: RealityGraph,
  spotlight: SpotlightProjection
): WorldWeaverViewport {
  const snapshot = graph.snapshot();

  if (snapshot.eventCount !== spotlight.eventCount) {
    throw new Error("Spotlight projection is stale relative to Reality Graph");
  }

  const topology = activeTopology(graph);
  const visible = new Set(spotlight.visibleNodeIds);
  const nodeById = new Map(
    snapshot.nodes
      .filter(node => node.status !== "superseded")
      .map(node => [node.id, node] as const)
  );

  const contradictionCounts = new Map<string, number>();
  const contradictionReport = queryContradictions(graph);

  for (const finding of contradictionReport.findings) {
    if (finding.resolutionState !== "unresolved") continue;

    contradictionCounts.set(
      finding.fromNodeId,
      (contradictionCounts.get(finding.fromNodeId) ?? 0) + 1
    );
    contradictionCounts.set(
      finding.toNodeId,
      (contradictionCounts.get(finding.toNodeId) ?? 0) + 1
    );
  }

  const visibleNodes = spotlight.visibleNodeIds.map(nodeId => {
    const node = nodeById.get(nodeId);

    if (!node) {
      throw new Error(`Spotlight references inactive node: ${nodeId}`);
    }

    return {
      id: node.id,
      kind: node.kind,
      name: node.name,
      status: node.status,
      attributes: structuredClone(node.attributes),
      unresolvedContradictionCount:
        contradictionCounts.get(node.id) ?? 0,
    } satisfies ViewportNode;
  });

  const visibleEdges = topology.edges
    .filter(edge => visible.has(edge.from) && visible.has(edge.to))
    .map(edge => ({
      id: edge.id,
      kind: edge.kind,
      from: edge.from,
      to: edge.to,
      status: edge.status,
      ...(edge.attributes
        ? { attributes: structuredClone(edge.attributes) }
        : {}),
    } satisfies ViewportEdge));

  return {
    eventCount: snapshot.eventCount,
    capacity: spotlight.capacity,
    visibleNodes,
    visibleEdges,
    hiddenNodeCount: spotlight.hiddenNodeCount,
    anchorNodeIds: [...spotlight.anchorNodeIds],
  };
}
