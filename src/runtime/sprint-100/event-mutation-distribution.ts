import { createHash } from "node:crypto";
import type { RealityEdge, RealityEvent, RealityNode } from "../../contracts.js";
import { RealityGraph } from "../../reality-graph.js";
import type { RealityBranch } from "../branches.js";
import { isBranchStale } from "../branches.js";
import { mutationTargetKey } from "../mutation-target.js";
import { replayRealityEvents } from "../replay.js";

export interface EventMutationDistributionProjection {
  feature: "event-mutation-distribution";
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

function base(feature: "event-mutation-distribution", total: number, buckets: Record<string, number>, subjects: string[], findings: string[], metadata: Record<string, string | number | boolean>): EventMutationDistributionProjection {
  return {
    feature,
    total,
    buckets: sortedRecord(buckets),
    subjects: [...subjects].sort(),
    findings: [...findings].sort(),
    metadata: Object.fromEntries(Object.entries(metadata).sort(([a], [b]) => a.localeCompare(b))),
  };
}

export function projectEventMutationDistribution(graph: RealityGraph): EventMutationDistributionProjection {
  const items = graph.events();
  const buckets: Record<string, number> = {};
  for (const event of items) {
    bump(buckets, event.mutation.type);
  }
  return base("event-mutation-distribution", items.length, buckets, [], [], { distinctBuckets: Object.keys(buckets).length });
}
