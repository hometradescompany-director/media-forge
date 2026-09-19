import test from "node:test";
import assert from "node:assert/strict";
import {
  buildIntegrityHandoff,
  createMediaManifest,
  serializeManifest,
} from "./media/manifest.js";
import {
  CONTINUITY_ANCHOR_IDS,
  CONTINUITY_LOOM_STANDING,
  createContinuityLoom,
  referencesForAnchor,
  translateLoom,
} from "./media/continuity-loom.js";

test("MediaManifest is deterministic and preserves typed absence", () => {
  const input = {
    artifact: { artifactId: "art-1", mediaKind: "video" as const },
    parents: [{ artifactId: "art-0", mediaKind: "image" as const }],
    transformations: [
      { step: 2, operation: "upscale", inputs: ["art-0"], output: "art-1" },
      { step: 1, operation: "draft", inputs: ["art-0"], output: "art-0b" },
    ],
  };

  const a = createMediaManifest(input);
  const b = createMediaManifest(input);

  assert.equal(serializeManifest(a), serializeManifest(b));
  assert.equal(a.transformations[0].step, 1);
  assert.equal(a.rights.standing, "unknown");
  assert.equal(a.generation.state, "unknown");
  assert.equal(a.recordedAt.state, "unknown");

  const handoff = buildIntegrityHandoff(a);
  assert.equal(handoff.rightsStanding, "unknown");
  assert.equal(handoff.manifestDigestRef.state, "unknown");
  assert.deepEqual(handoff.parentIds, ["art-0"]);
});

test("prompt roles do not require prompt disclosure", () => {
  const manifest = createMediaManifest({
    artifact: { artifactId: "a", mediaKind: "image" },
    prompts: [{ role: "instruction", digest: "sha256:abc" }],
  });
  assert.equal(manifest.prompts[0].disclosedText, undefined);
});

test("Continuity Loom remains explicitly experimental", () => {
  assert.deepEqual(CONTINUITY_ANCHOR_IDS, [
    "character",
    "world",
    "motion",
    "voice",
    "style",
    "provenance",
  ]);

  const loom = createContinuityLoom("loom-1", [
    {
      anchor: "character",
      references: [
        { referenceId: "r1", role: "identity", mediaKind: "image" },
        { referenceId: "r2", role: "identity", mediaKind: "video" },
      ],
    },
  ]);

  assert.equal(loom.standing, CONTINUITY_LOOM_STANDING);
  assert.equal(loom.standing, "EXPERIMENTAL");
  assert.equal(referencesForAnchor(loom, "character").length, 2);
});

test("provider translation stays outside Continuity Loom core", () => {
  const loom = createContinuityLoom("loom-2", [
    {
      anchor: "voice",
      references: [{ referenceId: "v1", role: "audio", mediaKind: "audio" }],
    },
  ]);
  const translated = translateLoom(loom, (value) => ({
    vendorRefs: referencesForAnchor(value, "voice").map((r) => r.referenceId),
  }));
  assert.deepEqual(translated.vendorRefs, ["v1"]);
  assert.equal(JSON.stringify(loom).includes("vendorRefs"), false);
});
