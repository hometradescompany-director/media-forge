import { createHash } from "node:crypto";
import { RealityGraph } from "../../reality-graph.js";
import { replayRealityEvents } from "../replay.js";

export interface ReplayDeterminismAuditProjection {
  feature: "replay-determinism-audit";
  deterministic: boolean;
  sourceEventCount: number;
  replayEventCount: number;
  sourceDigest: string;
  replayDigest: string;
  findings: readonly string[];
}

function stableSnapshot(graph: RealityGraph): string {
  const snapshot = graph.snapshot();
  return JSON.stringify({
    nodes: [...snapshot.nodes].sort((a,b)=>a.id.localeCompare(b.id)),
    edges: [...snapshot.edges].sort((a,b)=>a.id.localeCompare(b.id)),
    eventCount: snapshot.eventCount,
  });
}

function digest(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function projectReplayDeterminismAudit(graph: RealityGraph): ReplayDeterminismAuditProjection {
  const sourceEvents = graph.events();
  const replayed = replayRealityEvents(sourceEvents);
  const sourcePayload = stableSnapshot(graph);
  const replayPayload = stableSnapshot(replayed);
  const sourceDigest = digest(sourcePayload);
  const replayDigest = digest(replayPayload);
  const findings: string[] = [];
  if (sourceDigest !== replayDigest) {
    findings.push("replayed projection diverges from current projection");
  }
  if (sourceEvents.length !== replayed.events().length) {
    findings.push("replayed event count diverges from source event count");
  }
  return {
    feature: "replay-determinism-audit",
    deterministic: findings.length === 0,
    sourceEventCount: sourceEvents.length,
    replayEventCount: replayed.events().length,
    sourceDigest,
    replayDigest,
    findings,
  };
}
