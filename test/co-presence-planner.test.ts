import assert from "node:assert/strict";
import test from "node:test";

import { planSynchronizedScenes } from "../src/production/co-presence-planner.js";

test("allocates scarce ensemble time from explicit human priorities", () => {
  const plan = planSynchronizedScenes([
    {
      sceneId: "scene:reunion",
      durationMinutes: 60,
      humanPriority: 100,
      presence: {
        sceneId: "scene:reunion",
        mode: "ensemble_required",
        requiredPerformerIds: ["performer:a", "performer:b"],
        reason: "Live ensemble timing is the scene.",
        declaredBy: "director:human",
      },
      availability: [
        {
          performerId: "performer:a",
          windows: [{ start: "2026-10-01T09:00:00Z", end: "2026-10-01T12:00:00Z" }],
        },
        {
          performerId: "performer:b",
          windows: [{ start: "2026-10-01T10:00:00Z", end: "2026-10-01T11:30:00Z" }],
        },
      ],
    },
  ]);

  assert.deepEqual(plan.unresolved, []);
  assert.deepEqual(plan.allocations, [
    {
      sceneId: "scene:reunion",
      start: "2026-10-01T10:00:00.000Z",
      end: "2026-10-01T11:00:00.000Z",
      performerIds: ["performer:a", "performer:b"],
    },
  ]);
});

test("reports no common window instead of degrading the scene", () => {
  const plan = planSynchronizedScenes([
    {
      sceneId: "scene:reunion",
      durationMinutes: 30,
      humanPriority: 10,
      presence: {
        sceneId: "scene:reunion",
        mode: "ensemble_required",
        requiredPerformerIds: ["performer:a", "performer:b"],
        reason: "Reciprocal performance required.",
        declaredBy: "director:human",
      },
      availability: [
        {
          performerId: "performer:a",
          windows: [{ start: "2026-10-01T09:00:00Z", end: "2026-10-01T10:00:00Z" }],
        },
        {
          performerId: "performer:b",
          windows: [{ start: "2026-10-01T11:00:00Z", end: "2026-10-01T12:00:00Z" }],
        },
      ],
    },
  ]);

  assert.deepEqual(plan.allocations, []);
  assert.deepEqual(plan.unresolved, [
    { sceneId: "scene:reunion", reason: "no_common_window" },
  ]);
});
