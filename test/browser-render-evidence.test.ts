import assert from "node:assert/strict";
import test from "node:test";
import {
  BROWSER_RENDER_SMOKE_CONTRACT,
  browserSmokePassed,
  validateBrowserRenderSmokeEvidence,
  type BrowserRenderSmokeEvidenceV1,
} from "../src/production/browser-render-evidence.js";

const valid = (): BrowserRenderSmokeEvidenceV1 => ({
  contract: BROWSER_RENDER_SMOKE_CONTRACT,
  fixture: "media-forge-browser-smoke/v1",
  browserName: "chromium",
  browserVersion: "1.2.3",
  userAgent: "test-agent",
  platform: "test-platform",
  gpuRenderer: "test-renderer",
  observedAt: "2026-09-20T00:00:00Z",
  probes: [
    { name: "canvas2d", ok: true },
    { name: "webgl", ok: true },
    { name: "webAudio", ok: true },
    { name: "videoPlayback", ok: true },
  ],
});

test("bounded browser evidence validates and passes only when every probe passes", () => {
  const evidence = valid();
  assert.deepEqual(validateBrowserRenderSmokeEvidence(evidence), []);
  assert.equal(browserSmokePassed(evidence), true);

  const failed = {
    ...evidence,
    probes: evidence.probes.map((probe) =>
      probe.name === "webgl" ? { ...probe, ok: false } : probe,
    ),
  };
  assert.equal(browserSmokePassed(failed), false);
});

test("missing and duplicate probes are explicit violations", () => {
  const evidence = valid();
  const malformed = {
    ...evidence,
    probes: [
      evidence.probes[0]!,
      evidence.probes[0]!,
      evidence.probes[2]!,
      evidence.probes[3]!,
    ],
  };
  const violations = validateBrowserRenderSmokeEvidence(malformed).join(" ");
  assert.match(violations, /duplicate probe: canvas2d/);
  assert.match(violations, /missing probe: webgl/);
});
