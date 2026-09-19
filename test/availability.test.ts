import assert from "node:assert/strict";
import test from "node:test";

import { intersectAvailability } from "../src/production/availability.js";

test("finds common time without inventing availability", () => {
  const result = intersectAvailability([
    {
      performerId: "performer:a",
      windows: [{ start: "2026-10-01T09:00:00Z", end: "2026-10-01T12:00:00Z" }],
    },
    {
      performerId: "performer:b",
      windows: [{ start: "2026-10-01T10:30:00Z", end: "2026-10-01T13:00:00Z" }],
    },
  ]);

  assert.deepEqual(result, [
    { start: "2026-10-01T10:30:00.000Z", end: "2026-10-01T12:00:00.000Z" },
  ]);
});

test("returns typed emptiness when performers never overlap", () => {
  const result = intersectAvailability([
    {
      performerId: "performer:a",
      windows: [{ start: "2026-10-01T09:00:00Z", end: "2026-10-01T10:00:00Z" }],
    },
    {
      performerId: "performer:b",
      windows: [{ start: "2026-10-01T11:00:00Z", end: "2026-10-01T12:00:00Z" }],
    },
  ]);

  assert.deepEqual(result, []);
});

test("rejects duplicate performer availability records", () => {
  assert.throws(
    () =>
      intersectAvailability([
        { performerId: "performer:a", windows: [] },
        { performerId: "performer:a", windows: [] },
      ]),
    /Duplicate availability/
  );
});
