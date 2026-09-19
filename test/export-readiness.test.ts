import assert from "node:assert/strict";
import test from "node:test";

import { assessExportReadiness } from "../src/production/export-readiness.js";

test("export stays blocked while a critical production absence remains", () => {
  assert.deepEqual(
    assessExportReadiness({
      unresolvedContinuityFindings: 1,
      missingConsentScopes: 0,
      unreviewedAssets: 0,
      missingSourceLineage: 0,
    }),
    { ready: false, blockers: ["continuity"] }
  );
});

test("export is ready only after all critical gates clear", () => {
  assert.deepEqual(
    assessExportReadiness({
      unresolvedContinuityFindings: 0,
      missingConsentScopes: 0,
      unreviewedAssets: 0,
      missingSourceLineage: 0,
    }),
    { ready: true, blockers: [] }
  );
});
