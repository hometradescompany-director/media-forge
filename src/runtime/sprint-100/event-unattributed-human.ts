import { createHash } from "node:crypto";
import type { RealityEdge, RealityEvent, RealityNode } from "../../contracts.js";
import { RealityGraph } from "../../reality-graph.js";
import type { RealityBranch } from "../branches.js";
import { isBranchStale } from "../branches.js";
import { mutationTargetKey } from "../mutation-target.js";
import { replayRealityEvents } from "../replay.js";

export interface EventUnattributedHumanProjection {
  feature: "event-unattributed-human";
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

function base(feature: "event-unattributed-human", total: number, buckets: Record<string, number>, subjects: string[], findings: string[], metadata: Record<string, string | number | boolean>): EventUnattributedHumanProjection {
  return {
    feature,
    total,
    buckets: sortedRecord(buckets),
    subjects: [...subjects].sort(),
    findings: [...findings].sort(),
    metadata: Object.fromEntries(Object.entries(metadata).sort(([a], [b]) => a.localeCompare(b))),
  };
}

export function projectEventUnattributedHuman(graph: RealityGraph): EventUnattributedHumanProjection {
  const events = graph.events();
  const subjects: string[] = [];
  const findings: string[] = [];
  const buckets: Record<string, number> = {};
  for (const event of events) {
    const occurred = Date.parse(event.occurredAt);
    const recorded = Date.parse(event.recordedAt);
    let hit = false;
    
    
    
    if (event.provenance.sourceType === "human" && !event.provenance.actorId) {
      hit = true; bump(buckets, "missing-actor"); findings.push(event.id + ": human provenance has no actorId");
    }
    
    if (hit) subjects.push(event.id);
  }
  return base("event-unattributed-human", events.length, buckets, subjects, findings, { affected: subjects.length });
}
