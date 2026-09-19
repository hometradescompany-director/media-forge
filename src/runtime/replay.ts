import type { RealityEvent } from "../contracts.js";
import { RealityGraph } from "../reality-graph.js";

export function replayRealityEvents(
  events: readonly RealityEvent[]
): RealityGraph {
  const graph = new RealityGraph();

  for (const event of events) {
    graph.append(event);
  }

  return graph;
}

export function serializeRealityEvents(
  events: readonly RealityEvent[]
): string {
  return JSON.stringify(events);
}

export function parseRealityEvents(serialized: string): RealityEvent[] {
  const parsed: unknown = JSON.parse(serialized);

  if (!Array.isArray(parsed)) {
    throw new Error("Reality event log must deserialize to an array");
  }

  return parsed as RealityEvent[];
}
