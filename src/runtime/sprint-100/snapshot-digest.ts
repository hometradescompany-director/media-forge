import { createHash } from "node:crypto";
import { RealityGraph } from "../../reality-graph.js";

export interface SnapshotDigestProjection {
  feature: "snapshot-digest";
  nodeCount: number;
  edgeCount: number;
  eventCount: number;
  nodeDigest: string;
  edgeDigest: string;
  snapshotDigest: string;
  algorithm: "sha256";
}

function hash(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

export function projectSnapshotDigest(graph: RealityGraph): SnapshotDigestProjection {
  const snapshot = graph.snapshot();
  const nodes = [...snapshot.nodes].sort((a,b)=>a.id.localeCompare(b.id));
  const edges = [...snapshot.edges].sort((a,b)=>a.id.localeCompare(b.id));
  const nodeDigest = hash(nodes);
  const edgeDigest = hash(edges);
  const snapshotDigest = hash({
    nodeDigest,
    edgeDigest,
    eventCount: snapshot.eventCount,
  });
  return {
    feature: "snapshot-digest",
    nodeCount: nodes.length,
    edgeCount: edges.length,
    eventCount: snapshot.eventCount,
    nodeDigest,
    edgeDigest,
    snapshotDigest,
    algorithm: "sha256",
  };
}
