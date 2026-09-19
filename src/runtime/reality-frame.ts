import { RealityGraph } from "../reality-graph.js";
import { projectWorldWeaverViewport, type WorldWeaverViewport } from "../world-weaver/viewport.js";
import {
  planAttentionCycle,
  type AttentionCycleRequest,
} from "./attention-cycle.js";
import {
  buildHydrationPacket,
  type HydrationPacket,
  type HydrationRequest,
} from "./lazy-hydration.js";

export interface RealityFrameHydrationRequest extends HydrationRequest {
  /**
   * Hard packet count bound for one client frame.
   */
  maxPackets: number;
  /**
   * Hard per-packet bound. When exceeded, the frame reports the node as
   * blocked rather than silently truncating causal evidence.
   */
  maxSourceEventsPerPacket: number;
}

export interface RealityFrameRequest {
  attention: AttentionCycleRequest;
  hydration: RealityFrameHydrationRequest;
}

export interface RealityFrameBackgroundItem {
  nodeId: string;
  reason: string;
  hydrated: boolean;
}

export interface RealityFrameHydrationBlock {
  nodeId: string;
  sourceEventCount: number;
  maxSourceEventsPerPacket: number;
  reason: "source-event-budget-exceeded";
}

export interface RealityFrame {
  eventCount: number;
  viewport: WorldWeaverViewport;
  backgroundWork: readonly RealityFrameBackgroundItem[];
  hydrationPackets: readonly HydrationPacket[];
  hydrationBlocked: readonly RealityFrameHydrationBlock[];
  metrics: {
    worldNodeCount: number;
    visibleNodeCount: number;
    hiddenNodeCount: number;
    backgroundNodeCount: number;
    deferredNodeCount: number;
    wakeNodeCount: number;
    sleepingNodeCount: number;
  };
  budgets: {
    visibleNodes: number;
    backgroundNodes: number;
    wakeNodes: number;
    hydrationPackets: number;
    hydrationContextNodesPerPacket: number;
    hydrationSourceEventsPerPacket: number;
  };
}

function assertFrameRequest(request: RealityFrameRequest): void {
  if (
    !Number.isInteger(request.hydration.maxPackets) ||
    request.hydration.maxPackets < 0
  ) {
    throw new Error("Hydration packet budget must be a non-negative integer");
  }

  if (
    !Number.isInteger(request.hydration.maxSourceEventsPerPacket) ||
    request.hydration.maxSourceEventsPerPacket < 0
  ) {
    throw new Error(
      "Hydration source-event budget must be a non-negative integer"
    );
  }
}

/**
 * Compile one bounded client-facing frame from the persistent Reality Graph.
 *
 * Server-side attention primitives may hold full off-screen ID sets for
 * planning. This boundary deliberately does not expose them. Client payload
 * cardinality is controlled by explicit budgets rather than total world size.
 */
export function compileRealityFrame(
  graph: RealityGraph,
  request: RealityFrameRequest
): RealityFrame {
  assertFrameRequest(request);

  const cycle = planAttentionCycle(graph, request.attention);
  const viewport = projectWorldWeaverViewport(graph, cycle.spotlight);
  const selectedBackground = new Set(
    cycle.continuity.backgroundWork.map(item => item.nodeId)
  );

  const eligibleWakeItems = cycle.wake.wakeItems
    .filter(item => selectedBackground.has(item.nodeId))
    .slice(0, request.hydration.maxPackets);

  const hydrationPackets: HydrationPacket[] = [];
  const hydrationBlocked: RealityFrameHydrationBlock[] = [];

  for (const wakeItem of eligibleWakeItems) {
    if (
      wakeItem.sourceEventIds.length >
      request.hydration.maxSourceEventsPerPacket
    ) {
      hydrationBlocked.push({
        nodeId: wakeItem.nodeId,
        sourceEventCount: wakeItem.sourceEventIds.length,
        maxSourceEventsPerPacket:
          request.hydration.maxSourceEventsPerPacket,
        reason: "source-event-budget-exceeded",
      });
      continue;
    }

    const hydrationRequest: HydrationRequest = {
      ...(request.hydration.maxRelationshipDepth !== undefined
        ? { maxRelationshipDepth: request.hydration.maxRelationshipDepth }
        : {}),
      ...(request.hydration.maxContextNodes !== undefined
        ? { maxContextNodes: request.hydration.maxContextNodes }
        : {}),
    };

    hydrationPackets.push(
      buildHydrationPacket(graph, wakeItem, hydrationRequest)
    );
  }

  const hydrated = new Set(
    hydrationPackets.map(packet => packet.nodeId)
  );

  const backgroundWork = cycle.continuity.backgroundWork.map(item => ({
    nodeId: item.nodeId,
    reason: item.reason,
    hydrated: hydrated.has(item.nodeId),
  }));

  return {
    eventCount: viewport.eventCount,
    viewport,
    backgroundWork,
    hydrationPackets,
    hydrationBlocked,
    metrics: {
      worldNodeCount: cycle.continuity.totalNodeCount,
      visibleNodeCount: viewport.visibleNodes.length,
      hiddenNodeCount: viewport.hiddenNodeCount,
      backgroundNodeCount: cycle.continuity.backgroundWork.length,
      deferredNodeCount: cycle.continuity.deferredNodeIds.length,
      wakeNodeCount: cycle.wake.wakeNodeIds.length,
      sleepingNodeCount: cycle.wake.sleepingNodeIds.length,
    },
    budgets: {
      visibleNodes: request.attention.spotlight.maxVisibleNodes,
      backgroundNodes: request.attention.continuity.maxBackgroundNodes,
      wakeNodes: request.attention.wake.maxWakeNodes,
      hydrationPackets: request.hydration.maxPackets,
      hydrationContextNodesPerPacket:
        request.hydration.maxContextNodes ?? 8,
      hydrationSourceEventsPerPacket:
        request.hydration.maxSourceEventsPerPacket,
    },
  };
}
