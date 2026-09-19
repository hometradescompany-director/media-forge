import type { RealityEvent } from "../contracts.js";
import { RealityGraph } from "../reality-graph.js";
import { replayRealityEvents } from "./replay.js";

export interface RealityBranch {
  branchId: string;
  worldId: string;
  baseEventCount: number;
  baseEventIds: readonly string[];
  events: readonly RealityEvent[];
}

export function createRealityBranch(
  parent: RealityGraph,
  branchId: string,
  worldId: string
): RealityBranch {
  if (!branchId.trim()) {
    throw new Error("Reality branch must preserve identity");
  }

  const parentEvents = parent.events();

  return {
    branchId,
    worldId,
    baseEventCount: parentEvents.length,
    baseEventIds: parentEvents.map(event => event.id),
    events: [],
  };
}

export function appendBranchEvent(
  branch: RealityBranch,
  event: RealityEvent
): RealityBranch {
  if (event.worldId !== branch.worldId) {
    throw new Error("Branch event belongs to another world");
  }

  if (
    branch.baseEventIds.includes(event.id) ||
    branch.events.some(existing => existing.id === event.id)
  ) {
    throw new Error(`Duplicate branch event: ${event.id}`);
  }

  return {
    ...branch,
    events: [...branch.events, structuredClone(event)],
  };
}

function assertParentFrontier(
  parent: RealityGraph,
  branch: RealityBranch
): readonly RealityEvent[] {
  const parentEvents = parent.events();

  if (parentEvents.length < branch.baseEventCount) {
    throw new Error("Parent history is shorter than the branch frontier");
  }

  const frontier = parentEvents.slice(0, branch.baseEventCount);

  for (let index = 0; index < branch.baseEventIds.length; index += 1) {
    if (frontier[index]?.id !== branch.baseEventIds[index]) {
      throw new Error("Parent history no longer matches branch ancestry");
    }
  }

  return frontier;
}

export function materializeBranch(
  parent: RealityGraph,
  branch: RealityBranch
): RealityGraph {
  const frontier = assertParentFrontier(parent, branch);
  return replayRealityEvents([...frontier, ...branch.events]);
}

export function isBranchStale(
  parent: RealityGraph,
  branch: RealityBranch
): boolean {
  assertParentFrontier(parent, branch);
  return parent.events().length !== branch.baseEventCount;
}
