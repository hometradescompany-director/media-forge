import assert from "node:assert/strict";
import test from "node:test";

import type { CaptureRecord } from "../src/production/capture.js";
import {
  bindPerformancesToCapture,
  resolvePerformanceLineage,
  validatePerformanceAssignments,
  type PerformanceAssignment,
} from "../src/production/performance-lineage.js";

function assignments(): PerformanceAssignment[] {
  return [
    {
      assignmentId: "perf:dean",
      sceneId: "scene:commercial",
      performerId: "performer:dean",
      representedNodeId: "character:dean",
      kind: "direct",
      declaredBy: "director",
    },
    {
      assignmentId: "perf:jeff-as-dean",
      sceneId: "scene:commercial",
      performerId: "performer:jeff",
      representedNodeId: "character:dean",
      kind: "understudy",
      sourceAssignmentId: "perf:dean",
      declaredBy: "director",
    },
    {
      assignmentId: "perf:chang-as-jeff-as-dean",
      sceneId: "scene:commercial",
      performerId: "performer:chang",
      representedNodeId: "character:dean",
      kind: "understudy",
      sourceAssignmentId: "perf:jeff-as-dean",
      declaredBy: "director",
    },
  ];
}

test("recursive understudy chain preserves role but not identity or authority", () => {
  const lineage = resolvePerformanceLineage(
    assignments(),
    "perf:chang-as-jeff-as-dean"
  );

  assert.deepEqual(lineage.assignmentIds, [
    "perf:dean",
    "perf:jeff-as-dean",
    "perf:chang-as-jeff-as-dean",
  ]);
  assert.deepEqual(lineage.performerIds, [
    "performer:dean",
    "performer:jeff",
    "performer:chang",
  ]);
  assert.equal(lineage.representedNodeId, "character:dean");
  assert.equal(lineage.representationDepth, 2);
  assert.equal(lineage.confersIdentity, false);
  assert.equal(lineage.confersAuthority, false);
});

test("substitution cannot silently change represented identity", () => {
  const broken = assignments();
  const leaf = broken[2]!;
  broken[2] = {
    ...leaf,
    representedNodeId: "character:jeff",
  };

  assert.throws(
    () => validatePerformanceAssignments(broken),
    /cannot silently change represented identity/
  );
});

test("lineage cycles are rejected", () => {
  const broken = assignments();
  const root = broken[0]!;
  broken[0] = {
    ...root,
    kind: "understudy",
    sourceAssignmentId: "perf:chang-as-jeff-as-dean",
  };

  assert.throws(
    () => validatePerformanceAssignments(broken),
    /cycle detected/
  );
});

test("capture binding preserves performer and represented role separately", () => {
  const capture: CaptureRecord = {
    captureId: "capture:1",
    sceneId: "scene:commercial",
    performerIds: ["performer:chang"],
    capturedAt: "2026-09-20T00:00:00Z",
    deviceRefs: ["camera:a"],
    sourceAssetIds: ["asset:raw"],
    humanDirected: true,
  };

  const bindings = bindPerformancesToCapture(
    capture,
    assignments(),
    ["perf:chang-as-jeff-as-dean"]
  );

  assert.deepEqual(bindings, [
    {
      captureId: "capture:1",
      assignmentId: "perf:chang-as-jeff-as-dean",
      performerId: "performer:chang",
      representedNodeId: "character:dean",
    },
  ]);
});

test("capture cannot claim a performer who was not present", () => {
  const capture: CaptureRecord = {
    captureId: "capture:1",
    sceneId: "scene:commercial",
    performerIds: ["performer:jeff"],
    capturedAt: "2026-09-20T00:00:00Z",
    deviceRefs: ["camera:a"],
    sourceAssetIds: ["asset:raw"],
    humanDirected: true,
  };

  assert.throws(
    () =>
      bindPerformancesToCapture(
        capture,
        assignments(),
        ["perf:chang-as-jeff-as-dean"]
      ),
    /does not contain performer/
  );
});
