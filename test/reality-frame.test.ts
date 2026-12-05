import assert from "node:assert/strict";
import test from "node:test";

import type { RealityEvent } from "../src/contracts.js";
import { RealityGraph } from "../src/reality-graph.js";
import { compileRealityFrame } from "../src/runtime/reality-frame.js";

function event(
  id: string,
  mutation: RealityEvent["mutation"],
  occurredAt: string
): RealityEvent {
  return {
    id,
    worldId: "world:large",
    occurredAt,
    recordedAt: occurredAt,
    provenance: {
      sourceType: "system",
      sourceId: "stress-test",
    },
    mutation,
  };
}

function largeGraph(nodeCount = 2000): RealityGraph {
  const graph = new RealityGraph();

  for (let i = 0; i < nodeCount; i += 1) {
    graph.append(
      event(
        `event:node:${i}`,
        {
          type: "upsert_node",
          node: {
            id: `node:${i}`,
            kind: "character",
            name: `Character ${i}`,
            status: "canonical",
            attributes: { index: i },
            version: 1,
          },
        },
        new Date(Date.UTC(2026, 8, 20, 0, 0, i % 60)).toISOString()
      )
    );
  }

  for (let i = 0; i < nodeCount - 1; i += 1) {
    graph.append(
      event(
        `event:edge:${i}`,
        {
          type: "upsert_edge",
          edge: {
            id: `edge:${i}`,
            kind: "depends_on",
            from: `node:${i}`,
            to: `node:${i + 1}`,
            status: "canonical",
          },
        },
        new Date(Date.UTC(2026, 8, 20, 1, 0, i % 60)).toISOString()
      )
    );
  }

  graph.append(
    event(
      "event:wake-target",
      {
        type: "upsert_node",
        node: {
          id: "node:25",
          kind: "character",
          name: "Character 25",
          status: "canonical",
          attributes: { index: 25, changed: true },
          version: 2,
        },
      },
      "2026-09-20T02:00:00Z"
    )
  );

  return graph;
}

test("client frame cardinality stays bounded as world size grows", () => {
  const graph = largeGraph(2000);
  const eventCount = graph.events().length;

  const frame = compileRealityFrame(graph, {
    attention: {
      spotlight: {
        maxVisibleNodes: 7,
        anchorNodeIds: ["node:0"],
        maxRelationshipDepth: 6,
      },
      wake: {
        sinceEventIndexExclusive: eventCount - 2,
        maxRelationshipDepth: 2,
        maxWakeNodes: 4,
      },
      continuity: {
        maxBackgroundNodes: 3,
        maxRelationshipDepth: 32,
      },
    },
    hydration: {
      maxPackets: 2,
      maxContextNodes: 3,
      maxRelationshipDepth: 1,
      maxSourceEventsPerPacket: 4,
    },
  });

  assert.equal(frame.metrics.worldNodeCount, 2000);
  assert.equal(frame.viewport.visibleNodes.length, 7);
  assert.ok(frame.backgroundWork.length <= 3);
  assert.ok(frame.hydrationPackets.length <= 2);

  for (const packet of frame.hydrationPackets) {
    assert.ok(packet.contextNodes.length <= 3);
    assert.ok(packet.sourceEvents.length <= 4);
  }

  const exposedNodeIds = new Set<string>([
    ...frame.viewport.visibleNodes.map(node => node.id),
    ...frame.backgroundWork.map(item => item.nodeId),
    ...frame.hydrationPackets.flatMap(packet => [
      packet.node.id,
      ...packet.contextNodes.map(node => node.id),
    ]),
  ]);

  assert.ok(exposedNodeIds.size < 30);
  assert.equal(frame.viewport.hiddenNodeCount, 1993);
  assert.equal(frame.metrics.visibleNodeCount, 7);
  assert.equal(frame.budgets.visibleNodes, 7);
  assert.equal(frame.budgets.backgroundNodes, 3);
  assert.equal(frame.budgets.hydrationPackets, 2);
});

test("frame does not expose full offscreen or deferred id lists", () => {
  const graph = largeGraph(500);
  const eventCount = graph.events().length;

  const frame = compileRealityFrame(graph, {
    attention: {
      spotlight: {
        maxVisibleNodes: 5,
        anchorNodeIds: ["node:0"],
      },
      wake: {
        sinceEventIndexExclusive: eventCount - 2,
        maxWakeNodes: 2,
      },
      continuity: {
        maxBackgroundNodes: 2,
      },
    },
    hydration: {
      maxPackets: 1,
      maxSourceEventsPerPacket: 2,
    },
  });

  const json = JSON.stringify(frame);
  assert.ok(!json.includes("offscreenNodeIds"));
  assert.ok(!json.includes("deferredNodeIds"));
  assert.ok(!json.includes("sleepingNodeIds"));
});

test("oversized causal evidence is blocked rather than silently truncated", () => {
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
  }, "2026-09-20T00:00:01Z"));

  graph.append(event("e:ab", {
    type: "upsert_edge",
    edge: {
      id: "ab",
      kind: "depends_on",
      from: "a",
      to: "b",
      status: "canonical",
    },
  }, "2026-09-20T00:00:02Z"));

  for (let version = 2; version <= 6; version += 1) {
    graph.append(event(`e:b:${version}`, {
      type: "upsert_node",
      node: {
        id: "b",
        kind: "character",
        name: "B",
        status: "canonical",
        attributes: { version },
        version,
      },
    }, new Date(Date.UTC(2026, 8, 20, 0, 0, version + 1)).toISOString()));
  }

  const frame = compileRealityFrame(graph, {
    attention: {
      spotlight: {
        maxVisibleNodes: 1,
        anchorNodeIds: ["a"],
        maxRelationshipDepth: 0,
      },
      wake: {
        sinceEventIndexExclusive: 2,
        maxRelationshipDepth: 1,
        maxWakeNodes: 1,
      },
      continuity: {
        maxBackgroundNodes: 1,
      },
    },
    hydration: {
      maxPackets: 1,
      maxSourceEventsPerPacket: 2,
    },
  });

  assert.equal(frame.hydrationPackets.length, 0);
  assert.deepEqual(frame.hydrationBlocked, [
    {
      nodeId: "b",
      sourceEventCount: 5,
      maxSourceEventsPerPacket: 2,
      reason: "source-event-budget-exceeded",
    },
  ]);
});

test("frame compilation is read-only", () => {
  const graph = largeGraph(100);
  const before = graph.snapshot();
  const eventCount = graph.events().length;

  compileRealityFrame(graph, {
    attention: {
      spotlight: {
        maxVisibleNodes: 4,
        anchorNodeIds: ["node:0"],
      },
      wake: {
        sinceEventIndexExclusive: eventCount - 2,
        maxWakeNodes: 2,
      },
      continuity: {
        maxBackgroundNodes: 2,
      },
    },
    hydration: {
      maxPackets: 1,
      maxSourceEventsPerPacket: 4,
    },
  });

  assert.deepEqual(graph.snapshot(), before);
});
