import assert from "node:assert/strict";
import test from "node:test";
import { canUseConsent, requireConsent } from "../src/production/consent.js";

test("unknown consent never becomes permission", () => {
  assert.equal(canUseConsent({
    performerId:"performer:a", scope:"likeness", status:"unknown",
    sourceId:"contract:1", effectiveAt:"2026-01-01T00:00:00Z"
  },"2026-09-20T00:00:00Z"), false);
});

test("expired consent is not silently reused", () => {
  assert.throws(() => requireConsent([{
    performerId:"performer:a", scope:"voice", status:"granted",
    sourceId:"contract:1", effectiveAt:"2026-01-01T00:00:00Z",
    expiresAt:"2026-06-01T00:00:00Z"
  }],"performer:a","voice","2026-09-20T00:00:00Z"), /Missing valid/);
});
