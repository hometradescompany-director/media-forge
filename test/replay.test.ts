import assert from "node:assert/strict";
import test from "node:test";

import type { RealityEvent } from "../src/contracts.js";
import {
  parseRealityEvents,
  replayRealityEvents,
  serializeRealityEvents,
} from "../src/runtime/replay.js";

test("serialized event history reconstructs the same reality projection", () => {
  const events: RealityEvent[] = [
    {
      id: "event:1",
      worldId: "world:demo",
      occurredAt: "2026-09-20T00:00:00Z",
      recordedAt: "2026-09-20T00:00:00Z",
      provenance: { sourceType: "human", sourceId: "test" },
      mutation: {
        type: "upsert_node",
        node: {
          id: "world:demo",
          kind: "world",
          name: "Demo",
          status: "canonical",
          attributes: {},
          version: 1,
        },
      },
    },
    {
      id: "event:2",
      worldId: "world:demo",
      occurredAt: "2026-09-20T00:01:00Z",
      recordedAt: "2026-09-20T00:01:00Z",
      provenance: { sourceType: "human", sourceId: "test" },
      mutation: {
        type: "upsert_node",
        node: {
          id: "character:a",
          kind: "character",
          name: "A",
          status: "canonical",
          attributes: { mood: "awake" },
          version: 1,
        },
      },
    },
  ];

  const before = replayRealityEvents(events).snapshot();
  const after = replayRealityEvents(
    parseRealityEvents(serializeRealityEvents(events))
  ).snapshot();

  assert.deepEqual(after, before);
});

test("malformed saved events fail closed with a precise index", () => {
  const valid = {
    id: "event:seed", worldId: "world:demo",
    occurredAt: "2026-09-20T00:00:00Z", recordedAt: "2026-09-20T00:00:00Z",
    provenance: { sourceType: "human", sourceId: "test" },
    mutation: { type: "upsert_node", node: {
      id: "world:demo", kind: "world", name: "Demo", status: "canonical",
      attributes: {}, version: 1
    } }
  };
  for (const invalid of [
    null, {}, { ...valid, id: "" }, { ...valid, worldId: 42 },
    { ...valid, provenance: { sourceType: "unknown", sourceId: "test" } },
    { ...valid, mutation: { type: "unknown" } },
    { ...valid, mutation: { ...valid.mutation, node: { ...valid.mutation.node, version: -1 } } },
    { ...valid, mutation: { ...valid.mutation, node: { ...valid.mutation.node, attributes: [] } } },
    { ...valid, mutation: { type: "upsert_edge", edge: { id: "x", kind: "contains", from: "a", status: "canonical" } } },
    { ...valid, mutation: { type: "supersede_node", nodeId: "x" } },
    { ...valid, mutation: { type: "supersede_edge", edgeId: "x", byEdgeId: null } },
  ]) {
    assert.throws(() => parseRealityEvents(JSON.stringify([valid, invalid])), /event at index 1/i);
  }
  assert.deepEqual(parseRealityEvents(JSON.stringify([valid])), [valid]);
});

test("typed replay refuses an unsupported mutation rather than recording phantom history", () => {
  const event = {
    id: "unknown", worldId: "world:demo",
    occurredAt: "2026-09-20T00:00:00Z", recordedAt: "2026-09-20T00:00:00Z",
    provenance: { sourceType: "human", sourceId: "test" },
    mutation: { type: "future_mutation" }
  } as unknown as RealityEvent;
  assert.throws(() => replayRealityEvents([event]), /unsupported reality mutation/i);
});
