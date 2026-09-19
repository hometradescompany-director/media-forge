import type {
  RealityEvent,
  RealityMutation,
} from "../contracts.js";
import { RealityGraph } from "../reality-graph.js";
import type { RealityBranch } from "./branches.js";
import type { BranchReconciliationPlan } from "./branch-reconciliation.js";

export interface BranchPromotionResult {
  branchId: string;
  committedBy: string;
  sourceBranchEventIds: readonly string[];
  promotionEventIds: readonly string[];
  parentEventCountBefore: number;
  parentEventCountAfter: number;
}

function canonicalizeMutation(
  mutation: RealityMutation
): RealityMutation {
  switch (mutation.type) {
    case "upsert_node":
      return {
        type: "upsert_node",
        node: {
          ...structuredClone(mutation.node),
          status: "canonical",
        },
      };

    case "upsert_edge":
      return {
        type: "upsert_edge",
        edge: {
          ...structuredClone(mutation.edge),
          status: "canonical",
        },
      };

    case "supersede_node":
      return structuredClone(mutation);

    case "supersede_edge":
      return structuredClone(mutation);
  }
}

function assertPlanStillApplies(
  parent: RealityGraph,
  branch: RealityBranch,
  plan: BranchReconciliationPlan
): void {
  if (plan.branchId !== branch.branchId) {
    throw new Error("Reconciliation plan belongs to another branch");
  }

  if (plan.status !== "clean" || plan.conflicts.length > 0) {
    throw new Error("Conflicted branch cannot be promoted");
  }

  if (parent.events().length !== plan.parentEventCount) {
    throw new Error("Parent moved after reconciliation; replan before promotion");
  }

  const currentBranchIds = branch.events.map(event => event.id);

  if (
    currentBranchIds.length !== plan.branchEventIds.length ||
    currentBranchIds.some((id, index) => id !== plan.branchEventIds[index])
  ) {
    throw new Error("Branch moved after reconciliation; replan before promotion");
  }

  if (
    plan.cleanBranchEventIds.length !== currentBranchIds.length ||
    plan.cleanBranchEventIds.some((id, index) => id !== currentBranchIds[index])
  ) {
    throw new Error("Promotion requires every branch event to reconcile cleanly");
  }
}

export function promoteRealityBranch(
  parent: RealityGraph,
  branch: RealityBranch,
  plan: BranchReconciliationPlan,
  committedBy: string,
  at: string
): BranchPromotionResult {
  if (!committedBy.trim()) {
    throw new Error("Branch promotion requires a human committer");
  }

  if (!Number.isFinite(Date.parse(at))) {
    throw new Error("Branch promotion requires a valid commit timestamp");
  }

  assertPlanStillApplies(parent, branch, plan);

  const parentEventCountBefore = parent.events().length;
  const promotionEventIds: string[] = [];

  branch.events.forEach((sourceEvent, index) => {
    const promotionEvent: RealityEvent = {
      id:
        "event:promotion:" +
        branch.branchId +
        ":" +
        index +
        ":" +
        sourceEvent.id,
      worldId: sourceEvent.worldId,
      occurredAt: at,
      recordedAt: at,
      provenance: {
        sourceType: "human",
        sourceId: sourceEvent.id,
        actorId: committedBy,
      },
      mutation: canonicalizeMutation(sourceEvent.mutation),
    };

    parent.append(promotionEvent);
    promotionEventIds.push(promotionEvent.id);
  });

  return {
    branchId: branch.branchId,
    committedBy,
    sourceBranchEventIds: branch.events.map(event => event.id),
    promotionEventIds,
    parentEventCountBefore,
    parentEventCountAfter: parent.events().length,
  };
}
