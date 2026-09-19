import assert from "node:assert/strict";
import test from "node:test";

import type { RealityEvent } from "../src/contracts.js";
import { RealityGraph } from "../src/reality-graph.js";
import { deriveCausalWake } from "../src/runtime/causal-wake.js";
import { buildHydrationPacket } from "../src/runtime/lazy-hydration.js";
import { projectSpotlight } from "../src/runtime/spotlight.js";

function event(
  id: string,
  mutation: RealityEvent["mutation"],
  occurredAt: string
): RealityEvent {
  return {
    id,
    worldId: "world:hydration",
    occurredAt,
    recordedAt: occurredAt,
    provenance: {
      sourceType: "human",
      sourceId: "test",
    },
    mutation,
  };
}

function graph(): RealityGraph {
  const graph = new RealityGraph();

  graph.append(event("e:a", {
    type: "upsert_node",
    node: {
      id: "a",
      kind: "character",
      name: "A",
      status: "canonical",
      attributes: {},
      version: 1,
    },
  }, "2026-09-20T00:00:00Z"));

  graph.append(event("e:b", {
    type: "upsert_node",
    node: {
      id: "b",
      kind: "character",
      name: "B",
      status: "canonical",
      attributes: {},
      version: 1,
    },
  }, "2026-09-20T00:01:00Z"));

  graph.append(event("e:c", {
    type: "upsert_node",
    node: {
      id: "c",
      kind: "character",
      name: "C",
      status: "canonical",
      attributes: {},
      version: 1,
    },
  }, "2026-09-20T00:02:00Z"));

  graph.append(event("e:d", {
    type: "upsert_node",
    node: {
      id: "d",
      kind: "character",
      name: "D",
      status: "canonical",
      attributes: {},
      version: 1,
    },
  }, "2026-09-20T00:03:00Z"));

  graph.append(event("e:ab", {
    type: "upsert_edge",
    edge: {
      id: "ab",
      kind: "depends_on",
      from: "a",
      to: "b",
      status: "canonical",
    },
  }, "2026-09-20T00:04:00Z"));

  graph.append(event("e:bc", {
    type: "upsert_edge",
    edge: {
      id: "bc",
      kind: "depends_on",
      from: "b",
      to: "c",
      status: "canonical",
    },
  }, "2026-09-20T00:05:00Z"));

  graph.append(event("e:update-c", {
    type: "upsert_node",
    node: {
      id: "c",
      kind: "character",
      name: "C",
      status: "canonical",
      attributes: { state: "changed" },
      version: 2,
    },
  }, "2026-09-20T00:06:00Z"));

  return graph;
}

test("hydration returns current node plus bounded causal context", () => {
  const reality = graph();
  const spotlight = projectSpotlight(reality, {
    maxVisibleNodes: 1,
    anchorNodeIds: ["a"],
    maxRelationshipDepth: 0,
  });

  const wake = deriveCausalWake(reality, spotlight, {
    sinceEventIndexExclusive: 5,
    maxRelationshipDepth: 1,
    maxWakeNodes: 2,
  });

  const item = wake.wakeItems.find(candidate => candidate.nodeId === "c");
  assert.ok(item);

  const packet = buildHydrationPacket(reality, item, {
    maxRelationshipDepth: 1,
    maxContextNodes: 1,
  });

  assert.equal(packet.nodeId, "c");
  assert.equal(packet.node.version, 2);
  assert.deepEqual(packet.node.attributes, { state: "changed" });
  assert.equal(packet.contextNodes.length, 1);
  assert.equal(packet.sourceEvents.length, 1);
  assert.equal(packet.sourceEvents[0]?.eventId, "e:update-c");
  assert.equal(packet.eventCount, reality.events().length);
});

test("hydration skips unrelated history instead of replaying it", () => {
  const reality = graph();
  const spotlight = projectSpotlight(reality, {
    maxVisibleNodes: 1,
    anchorNodeIds: ["a"],
    maxRelationshipDepth: 0,
  });

  const wake = deriveCausalWake(reality, spotlight, {
    sinceEventIndexExclusive: 5,
    maxRelationshipDepth: 1,
    maxWakeNodes: 2,
  });

  const item = wake.wakeItems.find(candidate => candidate.nodeId === "c");
  assert.ok(item);

  const packet = buildHydrationPacket(reality, item, {
    maxRelationshipDepth: 0,
    maxContextNodes: 0,
  });

  assert.deepEqual(packet.contextNodes, []);
  assert.deepEqual(packet.contextEdges, []);
  assert.equal(packet.sourceEvents.length, 1);
  assert.equal(
    packet.skippedEventCount,
    reality.events().length - packet.sourceEvents.length
  );
});

test("hydration refuses missing wake-event evidence", () => {
  const reality = graph();

  assert.throws(
    () =>
      buildHydrationPacket(
        reality,
        {
          nodeId: "c",
          reason: "direct-reality-event",
          distanceFromChange: 0,
          sourceEventIds: ["e:missing"],
        },
        {}
      ),
    /missing source events/
  );
});

test("hydration is read-only", () => {
  const reality = graph();
  const before = reality.snapshot();

  buildHydrationPacket(
    reality,
    {
      nodeId: "c",
      reason: "direct-reality-event",
      distanceFromChange: 0,
      sourceEventIds: ["e:update-c"],
    },
    { maxRelationshipDepth: 1 }
  );

  assert.deepEqual(reality.snapshot(), before);
});
