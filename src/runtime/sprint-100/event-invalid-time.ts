import { createHash } from "node:crypto";
import type { RealityEdge, RealityEvent, RealityNode } from "../../contracts.js";
import { RealityGraph } from "../../reality-graph.js";
import type { RealityBranch } from "../branches.js";
import { isBranchStale } from "../branches.js";
import { mutationTargetKey } from "../mutation-target.js";
import { replayRealityEvents } from "../replay.js";

export interface EventInvalidTimeProjection {
  feature: "event-invalid-time";
  total: number;
  buckets: Readonly<Record<string, number>>;
  subjects: readonly string[];
  findings: readonly string[];
  metadata: Readonly<Record<string, string | number | boolean>>;
}

function sortedRecord(input: Record<string, number>): Readonly<Record<string, number>> {
  return Object.fromEntries(Object.entries(input).sort(([a], [b]) => a.localeCompare(b)));
}

function bump(record: Record<string, number>, key: string): void {
  record[key] = (record[key] ?? 0) + 1;
}

function base(feature: "event-invalid-time", total: number, buckets: Record<string, number>, subjects: string[], findings: string[], metadata: Record<string, string | number | boolean>): EventInvalidTimeProjection {
  return {
    feature,
    total,
    buckets: sortedRecord(buckets),
    subjects: [...subjects].sort(),
    findings: [...findings].sort(),
    metadata: Object.fromEntries(Object.entries(metadata).sort(([a], [b]) => a.localeCompare(b))),
  };
}

export function projectEventInvalidTime(graph: RealityGraph): EventInvalidTimeProjection {
  const events = graph.events();
  const subjects: string[] = [];
  const findings: string[] = [];
  const buckets: Record<string, number> = {};
  for (const event of events) {
    const occurred = Date.parse(event.occurredAt);
    const recorded = Date.parse(event.recordedAt);
    let hit = false;
    
    
    if (!Number.isFinite(occurred) || !Number.isFinite(recorded)) {
      hit = true; bump(buckets, "invalid-time"); findings.push(event.id + ": invalid timestamp");
    }
    
    
    if (hit) subjects.push(event.id);
  }
  return base("event-invalid-time", events.length, buckets, subjects, findings, { affected: subjects.length });
}
