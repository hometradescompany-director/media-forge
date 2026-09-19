import assert from "node:assert/strict";
import test from "node:test";

import { topologicalShotOrder } from "../src/production/shot-dependencies.js";

test("orders shots without violating declared dependencies", () => {
  assert.deepEqual(
    topologicalShotOrder({
      shots: ["shot:master", "shot:insert", "shot:reaction"],
      dependencies: [
        {
          fromShotId: "shot:master",
          toShotId: "shot:reaction",
          reason: "Reaction eyeline derives from master blocking.",
        },
        {
          fromShotId: "shot:master",
          toShotId: "shot:insert",
          reason: "Insert continuity derives from master action.",
        },
      ],
    }),
    ["shot:master", "shot:insert", "shot:reaction"]
  );
});

test("rejects circular production dependencies", () => {
  assert.throws(
    () =>
      topologicalShotOrder({
        shots: ["shot:a", "shot:b"],
        dependencies: [
          { fromShotId: "shot:a", toShotId: "shot:b", reason: "A before B" },
          { fromShotId: "shot:b", toShotId: "shot:a", reason: "B before A" },
        ],
      }),
    /cycle/
  );
});
