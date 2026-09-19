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
