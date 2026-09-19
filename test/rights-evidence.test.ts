import assert from "node:assert/strict";
import test from "node:test";

import {
  assessLikenessRights,
  toForgeRightsEvidenceProjection,
  validateLikenessRightsEvidence,
  type LikenessRightsEvidence,
} from "../src/production/rights-evidence.js";

const verified = (
  subjectRef: string,
  evidenceId = `rights:${subjectRef}`,
): LikenessRightsEvidence => ({
  evidenceId,
  subjectRef,
  assetRef: "asset:scene-1",
  standing: "verified",
  basis: "subject_consent",
  evidence: {
    kind: "known",
    ref: `consent:${subjectRef}`,
    sourceType: "consent_record",
  },
  recordedAt: "2026-09-20T00:00:00Z",
  recordedByRef: "operator:steward",
});

test("verified standing requires known evidence", () => {
  const bad = {
    ...verified("subject:a"),
    evidence: { kind: "unknown", reason: "missing" } as const,
  };
  assert.match(
    validateLikenessRightsEvidence(bad).join(" "),
    /verified standing requires known evidence/,
  );
});

test("no records stays typed unknown", () => {
  const result = assessLikenessRights([], "2026-09-20T01:00:00Z");
  assert.equal(result.standing, "unknown");
  assert.deepEqual(result.causes, ["no_evidence"]);
  assert.equal(result.evidenceRef.kind, "unknown");
});

test("one unresolved represented subject keeps aggregate rights unknown", () => {
  const unknown: LikenessRightsEvidence = {
    evidenceId: "rights:subject:b",
    subjectRef: "subject:b",
    assetRef: "asset:scene-1",
    standing: "unknown",
    basis: "unknown",
    evidence: { kind: "unknown", reason: "consent record not located" },
    recordedAt: "2026-09-20T00:00:00Z",
    recordedByRef: "operator:steward",
  };

  const result = assessLikenessRights(
    [verified("subject:a"), unknown],
    "2026-09-20T01:00:00Z",
  );

  assert.equal(result.standing, "unknown");
  assert.deepEqual(result.causes, ["subject_rights_unknown"]);
});

test("verified and not-required subjects aggregate to verified", () => {
  const nonPerson: LikenessRightsEvidence = {
    evidenceId: "rights:subject:synthetic",
    subjectRef: "subject:synthetic",
    assetRef: "asset:scene-1",
    standing: "not_required",
    basis: "non_person",
    evidence: { kind: "not_applicable" },
    recordedAt: "2026-09-20T00:00:00Z",
    recordedByRef: "system:classifier",
  };

  const result = assessLikenessRights(
    [verified("subject:a"), nonPerson],
    "2026-09-20T01:00:00Z",
  );

  assert.equal(result.standing, "verified");
  assert.equal(result.evidenceRef.kind, "known");
});

test("asserted evidence never silently upgrades to verified", () => {
  const asserted: LikenessRightsEvidence = {
    evidenceId: "rights:subject:a:asserted",
    subjectRef: "subject:a",
    assetRef: "asset:scene-1",
    standing: "asserted",
    basis: "subject_consent",
    evidence: {
      kind: "known",
      ref: "operator-assertion:1",
      sourceType: "operator_evidence",
    },
    recordedAt: "2026-09-20T00:00:00Z",
    recordedByRef: "operator:steward",
  };

  const result = assessLikenessRights(
    [asserted],
    "2026-09-20T01:00:00Z",
  );

  assert.equal(result.standing, "asserted");
});

test("expired evidence becomes unknown at assessment time", () => {
  const expired: LikenessRightsEvidence = {
    ...verified("subject:a"),
    validUntil: "2026-09-19T23:59:59Z",
  };
  const result = assessLikenessRights(
    [expired],
    "2026-09-20T01:00:00Z",
  );
  assert.equal(result.standing, "unknown");
  assert.deepEqual(result.causes, ["no_current_evidence"]);
});

test("Atlas projection is bounded and contains only opaque refs plus standing", () => {
  const result = assessLikenessRights(
    [verified("subject:a")],
    "2026-09-20T01:00:00Z",
  );
  const projection = toForgeRightsEvidenceProjection(
    result,
    "2026-09-20T01:00:00Z",
  );

  assert.equal(projection.standing, "verified");
  assert.equal(projection.subjectCount, 1);
  assert.equal(projection.evidenceRef.kind, "known");
  assert.deepEqual(Object.keys(projection).sort(), [
    "assessedAt",
    "evidenceRef",
    "standing",
    "subjectCount",
  ]);
});
