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


test("capture source assets must be distinct and nonempty references", () => {
  const capture = {
    captureId: "capture:source-test", sceneId: "scene:source-test", performerIds: [],
    capturedAt: "2026-12-22T00:00:00Z", deviceRefs: ["component:solitaire"],
    humanDirected: true,
  };
  assert.throws(() => validateCapture({ ...capture, sourceAssetIds: [" "] }), /source asset/);
  assert.throws(() => validateCapture({ ...capture, sourceAssetIds: ["asset:1", "asset:1"] }), /duplicate source asset/);
  assert.doesNotThrow(() => validateCapture({ ...capture, sourceAssetIds: ["asset:1", "asset:2"] }));
});
