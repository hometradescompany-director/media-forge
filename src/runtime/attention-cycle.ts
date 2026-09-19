import { RealityGraph } from "../reality-graph.js";
import {
  deriveCausalWake,
  type CausalWakePlan,
  type CausalWakeRequest,
} from "./causal-wake.js";
import {
  planContinuityWork,
  type ContinuityBudgetRequest,
  type ContinuityWorkPlan,
} from "./continuity-budget.js";
import {
  projectSpotlight,
  type SpotlightProjection,
  type SpotlightRequest,
} from "./spotlight.js";

export interface AttentionCycleRequest {
  spotlight: SpotlightRequest;
  continuity: ContinuityBudgetRequest;
  wake: CausalWakeRequest;
}

export interface AttentionCycle {
  spotlight: SpotlightProjection;
  wake: CausalWakePlan;
  continuity: ContinuityWorkPlan;
}

export function planAttentionCycle(
  graph: RealityGraph,
  request: AttentionCycleRequest
): AttentionCycle {
  const spotlight = projectSpotlight(graph, request.spotlight);

  const wake = deriveCausalWake(
    graph,
    spotlight,
    request.wake
  );

  const explicitPriorities = request.continuity.priorityNodeIds ?? [];
  const combinedPriorities = [
    ...new Set([
      ...wake.wakeNodeIds,
      ...explicitPriorities,
    ]),
  ];

  const continuity = planContinuityWork(
    graph,
    spotlight,
    {
      ...request.continuity,
      priorityNodeIds: combinedPriorities,
    }
  );

  return {
    spotlight,
    wake,
    continuity,
  };
}
