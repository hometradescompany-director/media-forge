import { createHash } from "node:crypto";
import type { RealityEdge, RealityEvent, RealityNode } from "../../contracts.js";
import { RealityGraph } from "../../reality-graph.js";
import type { RealityBranch } from "../branches.js";
import { isBranchStale } from "../branches.js";
import { mutationTargetKey } from "../mutation-target.js";
import { replayRealityEvents } from "../replay.js";

export interface EventSystemAttributionProjection {
  feature: "event-system-attribution";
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

function base(feature: "event-system-attribution", total: number, buckets: Record<string, number>, subjects: string[], findings: string[], metadata: Record<string, string | number | boolean>): EventSystemAttributionProjection {
  return {
    feature,
    total,
    buckets: sortedRecord(buckets),
    subjects: [...subjects].sort(),
    findings: [...findings].sort(),
    metadata: Object.fromEntries(Object.entries(metadata).sort(([a], [b]) => a.localeCompare(b))),
  };
}

export function projectEventSystemAttribution(graph: RealityGraph): EventSystemAttributionProjection {
  const events = graph.events();
  const subjects: string[] = [];
  const findings: string[] = [];
  const buckets: Record<string, number> = {};
  for (const event of events) {
    const occurred = Date.parse(event.occurredAt);
    const recorded = Date.parse(event.recordedAt);
    let hit = false;
    
    
    
    
    if (event.provenance.sourceType === "system" && !event.provenance.sourceId.trim()) {
      hit = true; bump(buckets, "missing-source"); findings.push(event.id + ": system provenance has empty sourceId");
    }
    if (hit) subjects.push(event.id);
  }
  return base("event-system-attribution", events.length, buckets, subjects, findings, { affected: subjects.length });
}
