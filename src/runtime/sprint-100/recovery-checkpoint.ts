import { createHash } from "node:crypto";
import { RealityGraph } from "../../reality-graph.js";

export interface RecoveryCheckpointReceipt {
  contract: "RealityRecoveryCheckpoint/v1";
  checkpointId: string;
  worldIds: readonly string[];
  eventCount: number;
  nodeCount: number;
  edgeCount: number;
  lastEventId?: string;
  eventDigest: string;
  snapshotDigest: string;
}

function hash(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

export function projectRecoveryCheckpoint(
  graph: RealityGraph,
  checkpointId: string
): RecoveryCheckpointReceipt {
  if (!checkpointId.trim()) {
    throw new Error("recovery checkpoint requires identity");
  }
  const events = graph.events();
  const snapshot = graph.snapshot();
  const worldIds = [...new Set(events.map(event => event.worldId))].sort();
  const eventDigest = hash(events);
  const snapshotDigest = hash({
    nodes: [...snapshot.nodes].sort((a,b)=>a.id.localeCompare(b.id)),
    edges: [...snapshot.edges].sort((a,b)=>a.id.localeCompare(b.id)),
    eventCount: snapshot.eventCount,
  });
  return {
    contract: "RealityRecoveryCheckpoint/v1",
    checkpointId,
    worldIds,
    eventCount: events.length,
    nodeCount: snapshot.nodes.length,
    edgeCount: snapshot.edges.length,
    lastEventId: events.at(-1)?.id,
    eventDigest,
    snapshotDigest,
  };
}
