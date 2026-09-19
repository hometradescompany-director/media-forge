// Media Forge person-likeness / rights evidence.
//
// This module owns product-side evidence standing for whether a media operation
// involving a person's likeness has an evidenced basis. It does not grant legal
// rights, create consent, or make Atlas the authority. Unknown stays unknown.

export type LikenessRightsStanding =
  | "verified"
  | "asserted"
  | "not_required"
  | "unknown";

export type LikenessRightsBasis =
  | "subject_consent"
  | "licensed_material"
  | "public_domain"
  | "non_person"
  | "other"
  | "unknown";

export type RightsEvidenceRef =
  | {
      readonly kind: "known";
      readonly ref: string;
      readonly sourceType:
        | "consent_record"
        | "licence"
        | "release"
        | "source_manifest"
        | "operator_evidence"
        | "other";
    }
  | { readonly kind: "unknown"; readonly reason: string }
  | { readonly kind: "not_applicable" };

export interface LikenessRightsEvidence {
  readonly evidenceId: string;
  /** Opaque subject identity. Do not place names, emails or biometric data here. */
  readonly subjectRef: string;
  readonly assetRef: string;
  readonly standing: LikenessRightsStanding;
  readonly basis: LikenessRightsBasis;
  readonly evidence: RightsEvidenceRef;
  readonly jurisdictionRef?: string;
  readonly validFrom?: string;
  readonly validUntil?: string;
  readonly recordedAt: string;
  readonly recordedByRef: string;
}

export interface LikenessRightsAssessment {
  readonly standing: LikenessRightsStanding;
  readonly evidenceRef: RightsEvidenceRef;
  readonly evidenceIds: readonly string[];
  readonly subjectRefs: readonly string[];
  readonly causes: readonly string[];
}

const STANDINGS = new Set<LikenessRightsStanding>([
  "verified",
  "asserted",
  "not_required",
  "unknown",
]);
const BASES = new Set<LikenessRightsBasis>([
  "subject_consent",
  "licensed_material",
  "public_domain",
  "non_person",
  "other",
  "unknown",
]);

const nonEmpty = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

const validTimestamp = (value: unknown): value is string =>
  nonEmpty(value) && !Number.isNaN(Date.parse(value));

export function validateLikenessRightsEvidence(
  record: LikenessRightsEvidence,
): string[] {
  const violations: string[] = [];
  if (!nonEmpty(record.evidenceId)) violations.push("evidenceId must be non-empty.");
  if (!nonEmpty(record.subjectRef)) violations.push("subjectRef must be non-empty.");
  if (!nonEmpty(record.assetRef)) violations.push("assetRef must be non-empty.");
  if (!STANDINGS.has(record.standing)) violations.push("unsupported rights standing.");
  if (!BASES.has(record.basis)) violations.push("unsupported rights basis.");
  if (!validTimestamp(record.recordedAt)) violations.push("recordedAt must be a timestamp.");
  if (!nonEmpty(record.recordedByRef)) violations.push("recordedByRef must be non-empty.");

  if (record.evidence.kind === "known") {
    if (!nonEmpty(record.evidence.ref)) violations.push("known evidence ref must be non-empty.");
  } else if (record.evidence.kind === "unknown") {
    if (!nonEmpty(record.evidence.reason)) violations.push("unknown evidence must explain the absence.");
  }

  if (record.standing === "verified" && record.evidence.kind !== "known") {
    violations.push("verified standing requires known evidence.");
  }
  if (record.standing === "asserted" && record.evidence.kind === "not_applicable") {
    violations.push("asserted standing cannot use not_applicable evidence.");
  }
  if (
    record.standing === "not_required" &&
    record.evidence.kind === "unknown"
  ) {
    violations.push("not_required standing must state a known basis or not_applicable evidence.");
  }
  if (record.standing === "unknown" && record.evidence.kind === "known") {
    violations.push("unknown standing cannot carry evidence as if the basis were established.");
  }

  if (record.validFrom && !validTimestamp(record.validFrom)) {
    violations.push("validFrom must be a timestamp when present.");
  }
  if (record.validUntil && !validTimestamp(record.validUntil)) {
    violations.push("validUntil must be a timestamp when present.");
  }
  if (
    record.validFrom &&
    record.validUntil &&
    Date.parse(record.validFrom) > Date.parse(record.validUntil)
  ) {
    violations.push("validFrom must not be after validUntil.");
  }

  return violations;
}

const rank: Record<LikenessRightsStanding, number> = {
  verified: 3,
  asserted: 2,
  not_required: 3,
  unknown: 0,
};

export function assessLikenessRights(
  records: readonly LikenessRightsEvidence[],
  at: string,
): LikenessRightsAssessment {
  if (!validTimestamp(at)) throw new Error("at must be a timestamp.");

  if (records.length === 0) {
    return {
      standing: "unknown",
      evidenceRef: { kind: "unknown", reason: "no likeness-rights evidence supplied" },
      evidenceIds: [],
      subjectRefs: [],
      causes: ["no_evidence"],
    };
  }

  const valid = records.filter((record) => {
    if (validateLikenessRightsEvidence(record).length > 0) return false;
    if (record.validFrom && Date.parse(at) < Date.parse(record.validFrom)) return false;
    if (record.validUntil && Date.parse(at) > Date.parse(record.validUntil)) return false;
    return true;
  });

  if (valid.length === 0) {
    return {
      standing: "unknown",
      evidenceRef: { kind: "unknown", reason: "no valid likeness-rights evidence applies at assessment time" },
      evidenceIds: [],
      subjectRefs: [],
      causes: ["no_current_evidence"],
    };
  }

  // Every represented person must have a non-unknown current record. One
  // unresolved subject keeps the aggregate result unknown rather than allowing
  // a stronger record for another subject to mask the gap.
  const bySubject = new Map<string, LikenessRightsEvidence[]>();
  for (const record of valid) {
    const list = bySubject.get(record.subjectRef) ?? [];
    list.push(record);
    bySubject.set(record.subjectRef, list);
  }

  const selected = [...bySubject.values()].map((list) =>
    list.slice().sort((a, b) => rank[b.standing] - rank[a.standing])[0]!,
  );

  if (selected.some((record) => record.standing === "unknown")) {
    return {
      standing: "unknown",
      evidenceRef: { kind: "unknown", reason: "one or more likeness subjects remain unresolved" },
      evidenceIds: selected.map((record) => record.evidenceId),
      subjectRefs: selected.map((record) => record.subjectRef),
      causes: ["subject_rights_unknown"],
    };
  }

  const allNotRequired = selected.every(
    (record) => record.standing === "not_required",
  );
  const allVerifiedOrNotRequired = selected.every(
    (record) =>
      record.standing === "verified" || record.standing === "not_required",
  );

  const standing: LikenessRightsStanding = allNotRequired
    ? "not_required"
    : allVerifiedOrNotRequired
      ? "verified"
      : "asserted";

  return {
    standing,
    evidenceRef: {
      kind: "known",
      ref: selected.map((record) => record.evidenceId).sort().join(","),
      sourceType: "source_manifest",
    },
    evidenceIds: selected.map((record) => record.evidenceId),
    subjectRefs: selected.map((record) => record.subjectRef),
    causes: [],
  };
}

export interface ForgeRightsEvidenceProjectionV1 {
  readonly standing: LikenessRightsStanding;
  readonly evidenceRef: RightsEvidenceRef;
  readonly subjectCount: number;
  readonly assessedAt: string;
}

export function toForgeRightsEvidenceProjection(
  assessment: LikenessRightsAssessment,
  assessedAt: string,
): ForgeRightsEvidenceProjectionV1 {
  if (!validTimestamp(assessedAt)) throw new Error("assessedAt must be a timestamp.");
  return {
    standing: assessment.standing,
    evidenceRef: assessment.evidenceRef,
    subjectCount: assessment.subjectRefs.length,
    assessedAt,
  };
}
