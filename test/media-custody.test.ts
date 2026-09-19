import assert from "node:assert/strict";
import test from "node:test";

import {
  isInspectionCapability,
  isRenderCapability,
} from "../src/media/capabilities.js";
import {
  CONTINUITY_LOOM_STANDING,
  createContinuityLoom,
} from "../src/media/continuity-loom.js";
import {
  createMediaManifest,
  serializeManifest,
} from "../src/media/manifest.js";

test("inspection capability cannot be mistaken for a renderer", () => {
  assert.equal(isInspectionCapability("inspect.regionPreservation"), true);
  assert.equal(isRenderCapability("inspect.regionPreservation"), false);
});

test("Continuity Loom remains explicitly experimental", () => {
  const loom = createContinuityLoom("loom:demo");
  assert.equal(loom.standing, CONTINUITY_LOOM_STANDING);
  assert.equal(loom.bindings.length, 6);
});

test("media manifest is a derived projection with source-event lineage", () => {
  const manifest = createMediaManifest({
    artifact: { artifactId: "asset:1", mediaKind: "video" },
    sourceEventIds: ["event:capture:1"],
    recordedAt: "2026-09-20T00:00:00Z",
  });

  assert.equal(manifest.standing, "derived_projection");
  assert.deepEqual(manifest.sourceEventIds, ["event:capture:1"]);
  assert.match(serializeManifest(manifest), /sourceEventIds/);
});

test("media manifest refuses to become parentless history", () => {
  assert.throws(
    () =>
      createMediaManifest({
        artifact: { artifactId: "asset:1", mediaKind: "image" },
        sourceEventIds: [],
      }),
    /source event lineage/
  );
});
