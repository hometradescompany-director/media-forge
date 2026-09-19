import assert from "node:assert/strict";
import test from "node:test";
import { validateCapture } from "../src/production/capture.js";

test("capture provenance cannot exist without source assets", () => {
  assert.throws(() => validateCapture({
    captureId:"capture:1", sceneId:"scene:1", performerIds:["performer:a"],
    capturedAt:"2026-09-20T00:00:00Z", deviceRefs:["device:camera"], sourceAssetIds:[],
    humanDirected:true
  }), /source asset/);
});
