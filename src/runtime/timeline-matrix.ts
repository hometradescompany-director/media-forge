import { RealityGraph } from "../reality-graph.js";
import type { RealityBranch } from "./branches.js";
import { planBranchReconciliation } from "./branch-reconciliation.js";
import { mutationTargetKey } from "./mutation-target.js";

export interface TimelineTargetSummary {
  target: string;
  eventIds: readonly string[];
}

export interface TimelineSummary {
  branchId: string;
  branchEventCount: number;
  stale: boolean;
  reconciliationStatus: "clean" | "conflicted";
  targets: readonly TimelineTargetSummary[];
}

export interface TimelineCollision {
  target: string;
  branches: readonly {
    branchId: string;
    eventIds: readonly string[];
  }[];
}

export interface TimelineMatrix {
  worldId: string;
  sharedBaseEventCount: number;
  branchIds: readonly string[];
  timelines: readonly TimelineSummary[];
  collisions: readonly TimelineCollision[];
}

function sameArray(
  left: readonly string[],
  right: readonly string[]
): boolean {
  return (
    left.length === right.length &&
    left.every((value, index) => value === right[index])
  );
}

export function compareRealityBranches(
  parent: RealityGraph,
  branches: readonly RealityBranch[]
): TimelineMatrix {
  if (branches.length === 0) {
    throw new Error("Timeline matrix requires at least one branch");
  }

  const first = branches[0]!;
  const seenIds = new Set<string>();

  for (const branch of branches) {
    if (seenIds.has(branch.branchId)) {
      throw new Error(`Duplicate timeline branch: ${branch.branchId}`);
    }
    seenIds.add(branch.branchId);

    if (branch.worldId !== first.worldId) {
      throw new Error("Timeline matrix branches must belong to one world");
    }

    if (
      branch.baseEventCount !== first.baseEventCount ||
      !sameArray(branch.baseEventIds, first.baseEventIds)
    ) {
      throw new Error("Timeline matrix branches must share exact ancestry");
    }
  }

  const targetBranches = new Map<
    string,
    Array<{ branchId: string; eventIds: string[] }>
  >();

  const timelines = branches.map(branch => {
    const reconciliation = planBranchReconciliation(parent, branch);
    const targetEvents = new Map<string, string[]>();

    for (const event of branch.events) {
      const target = mutationTargetKey(event.mutation);
      const ids = targetEvents.get(target) ?? [];
      ids.push(event.id);
      targetEvents.set(target, ids);
    }

    const targets = [...targetEvents.entries()]
      .map(([target, eventIds]) => ({ target, eventIds }))
      .sort((a, b) => a.target.localeCompare(b.target));

    for (const target of targets) {
      const current = targetBranches.get(target.target) ?? [];
      current.push({
        branchId: branch.branchId,
        eventIds: [...target.eventIds],
      });
      targetBranches.set(target.target, current);
    }

    return {
      branchId: branch.branchId,
      branchEventCount: branch.events.length,
      stale: reconciliation.stale,
      reconciliationStatus: reconciliation.status,
      targets,
    } satisfies TimelineSummary;
  });

  const collisions = [...targetBranches.entries()]
    .filter(([, entries]) => entries.length > 1)
    .map(([target, entries]) => ({
      target,
      branches: entries.sort((a, b) =>
        a.branchId.localeCompare(b.branchId)
      ),
    }))
    .sort((a, b) => a.target.localeCompare(b.target));

  return {
    worldId: first.worldId,
    sharedBaseEventCount: first.baseEventCount,
    branchIds: branches.map(branch => branch.branchId),
    timelines,
    collisions,
  };
}
