import assert from "node:assert/strict";
import test from "node:test";
import { validateDerivative } from "../src/production/derivatives.js";

test("derived media cannot erase its parentage", () => {
  assert.throws(() => validateDerivative({
    assetId:"asset:derived", kind:"cleanup", parentAssetIds:[],
    createdBy:"system:cleanup", createdAt:"2026-09-20T00:00:00Z"
  }), /parent asset lineage/);
});
