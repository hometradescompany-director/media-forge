import type { RealityEvent } from "../contracts.js";
import { RealityGraph } from "../reality-graph.js";
import type { RealityBranch } from "./branches.js";
import { materializeBranch } from "./branches.js";
import { mutationTargetKey } from "./mutation-target.js";

export interface BranchConflict {
  target: string;
  branchEventId: string;
  parentEventIds: readonly string[];
}

export interface BranchReconciliationPlan {
  branchId: string;
  branchBaseEventCount: number;
  parentEventCount: number;
  branchEventIds: readonly string[];
  stale: boolean;
  cleanBranchEventIds: readonly string[];
  conflicts: readonly BranchConflict[];
  unrelatedParentEventIds: readonly string[];
  status: "clean" | "conflicted";
}

export function planBranchReconciliation(
  parent: RealityGraph,
  branch: RealityBranch
): BranchReconciliationPlan {
  // Validate that the branch can still be replayed from its declared ancestry.
  materializeBranch(parent, branch);

  const parentEvents = parent.events();
  const parentDelta = parentEvents.slice(branch.baseEventCount);
  const parentByTarget = new Map<string, RealityEvent[]>();

  for (const event of parentDelta) {
    const target = mutationTargetKey(event.mutation);
    const current = parentByTarget.get(target) ?? [];
    current.push(event);
    parentByTarget.set(target, current);
  }

  const conflicts: BranchConflict[] = [];
  const cleanBranchEventIds: string[] = [];
  const conflictingParentIds = new Set<string>();

  for (const event of branch.events) {
    const target = mutationTargetKey(event.mutation);
    const parentConflicts = parentByTarget.get(target) ?? [];

    if (parentConflicts.length === 0) {
      cleanBranchEventIds.push(event.id);
      continue;
    }

    for (const parentEvent of parentConflicts) {
      conflictingParentIds.add(parentEvent.id);
    }

    conflicts.push({
      target,
      branchEventId: event.id,
      parentEventIds: parentConflicts.map(parentEvent => parentEvent.id),
    });
  }

  return {
    branchId: branch.branchId,
    branchBaseEventCount: branch.baseEventCount,
    parentEventCount: parentEvents.length,
    branchEventIds: branch.events.map(event => event.id),
    stale: parentEvents.length !== branch.baseEventCount,
    cleanBranchEventIds,
    conflicts,
    unrelatedParentEventIds: parentDelta
      .filter(event => !conflictingParentIds.has(event.id))
      .map(event => event.id),
    status: conflicts.length === 0 ? "clean" : "conflicted",
  };
}
