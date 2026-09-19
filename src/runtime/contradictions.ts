import { RealityGraph } from "../reality-graph.js";
import { activeTopology } from "./topology.js";

export type ContradictionResolutionState =
  | "unresolved"
  | "resolved";

export interface ContradictionFinding {
  contradictionEdgeId: string;
  fromNodeId: string;
  toNodeId: string;
  resolutionState: ContradictionResolutionState;
  resolutionEdgeIds: readonly string[];
}

export interface ContradictionReport {
  findings: readonly ContradictionFinding[];
  unattachedResolutionEdgeIds: readonly string[];
}

function contradictionReference(
  attributes: Readonly<Record<string, unknown>> | undefined
): string | undefined {
  const value = attributes?.contradictionEdgeId;
  return typeof value === "string" && value.trim() ? value : undefined;
}

export function queryContradictions(
  graph: RealityGraph,
  nodeId?: string
): ContradictionReport {
  const topology = activeTopology(graph);

  if (nodeId && !topology.nodeIds.includes(nodeId)) {
    throw new Error(`Unknown contradiction query node: ${nodeId}`);
  }

  const contradictions = topology.edges
    .filter(edge => edge.kind === "contradicts")
    .filter(edge =>
      nodeId === undefined ||
      edge.from === nodeId ||
      edge.to === nodeId
    );

  const contradictionIds = new Set(
    topology.edges
      .filter(edge => edge.kind === "contradicts")
      .map(edge => edge.id)
  );

  const resolutionsByContradiction = new Map<string, string[]>();
  const unattachedResolutionEdgeIds: string[] = [];

  for (const edge of topology.edges.filter(edge => edge.kind === "resolves")) {
    const reference = contradictionReference(edge.attributes);

    if (!reference || !contradictionIds.has(reference)) {
      unattachedResolutionEdgeIds.push(edge.id);
      continue;
    }

    const ids = resolutionsByContradiction.get(reference) ?? [];
    ids.push(edge.id);
    resolutionsByContradiction.set(reference, ids);
  }

  const findings = contradictions.map(edge => {
    const resolutionEdgeIds = [
      ...(resolutionsByContradiction.get(edge.id) ?? []),
    ].sort();

    return {
      contradictionEdgeId: edge.id,
      fromNodeId: edge.from,
      toNodeId: edge.to,
      resolutionState:
        resolutionEdgeIds.length > 0 ? "resolved" : "unresolved",
      resolutionEdgeIds,
    } satisfies ContradictionFinding;
  });

  return {
    findings: findings.sort((a, b) =>
      a.contradictionEdgeId.localeCompare(b.contradictionEdgeId)
    ),
    unattachedResolutionEdgeIds: unattachedResolutionEdgeIds.sort(),
  };
}
