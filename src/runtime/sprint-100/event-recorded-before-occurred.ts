import { createHash } from "node:crypto";
import type { RealityEdge, RealityEvent, RealityNode } from "../../contracts.js";
import { RealityGraph } from "../../reality-graph.js";
import type { RealityBranch } from "../branches.js";
import { isBranchStale } from "../branches.js";
import { mutationTargetKey } from "../mutation-target.js";
import { replayRealityEvents } from "../replay.js";

export interface EventRecordedBeforeOccurredProjection {
  feature: "event-recorded-before-occurred";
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

function base(feature: "event-recorded-before-occurred", total: number, buckets: Record<string, number>, subjects: string[], findings: string[], metadata: Record<string, string | number | boolean>): EventRecordedBeforeOccurredProjection {
  return {
    feature,
    total,
    buckets: sortedRecord(buckets),
    subjects: [...subjects].sort(),
    findings: [...findings].sort(),
    metadata: Object.fromEntries(Object.entries(metadata).sort(([a], [b]) => a.localeCompare(b))),
  };
}

export function projectEventRecordedBeforeOccurred(graph: RealityGraph): EventRecordedBeforeOccurredProjection {
  const events = graph.events();
  const subjects: string[] = [];
  const findings: string[] = [];
  const buckets: Record<string, number> = {};
  for (const event of events) {
    const occurred = Date.parse(event.occurredAt);
    const recorded = Date.parse(event.recordedAt);
    let hit = false;
    
    if (Number.isFinite(occurred) && Number.isFinite(recorded) && recorded < occurred) {
      hit = true; bump(buckets, "recorded-before-occurred"); findings.push(event.id + ": recordedAt precedes occurredAt");
    }
    
    
    
    if (hit) subjects.push(event.id);
  }
  return base("event-recorded-before-occurred", events.length, buckets, subjects, findings, { affected: subjects.length });
}
