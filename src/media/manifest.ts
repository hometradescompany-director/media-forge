import type { MediaKind } from "./capabilities.js";

export type Known<T> =
  | { state: "known"; value: T }
  | { state: "unknown"; reason?: string }
  | { state: "not_applicable" };

export const known = <T>(value: T): Known<T> => ({ state: "known", value });
export const unknown = (reason?: string): Known<never> =>
  reason ? { state: "unknown", reason } : { state: "unknown" };
export const notApplicable = (): Known<never> => ({ state: "not_applicable" });

export interface ArtifactRef {
  artifactId: string;
  mediaKind: MediaKind;
  locator?: string;
}

export interface GenerationIdentity {
  providerId: string;
  vendor: string;
  modelId: string;
  executed: boolean;
}

export interface PromptRoleRecord {
  role: "instruction" | "negative" | "style" | "continuity" | "system";
  digest?: string;
  disclosedText?: string;
}

export interface ReferenceRoleRecord {
  role:
    | "first_frame"
    | "last_frame"
    | "identity"
    | "environment"
    | "audio"
    | "style";
  referenceId: string;
  mediaKind: MediaKind | "document";
}

export interface TransformationRecord {
  step: number;
  operation: string;
  capabilityId?: string;
  inputAssetIds: readonly string[];
  outputAssetId: string;
  sourceRecordId: string;
  note?: string;
}

export type RightsStanding = "unknown" | "declared" | "verified";

export interface RightsRecord {
  standing: RightsStanding;
  licenseId?: string;
  holder?: string;
  note?: string;
}

export interface ProtectedRegionRef {
  regionId: string;
  descriptorRef: string;
  intent: "MUST_PRESERVE";
  integrityStatus: "unchecked" | "preserved" | "violated" | "indeterminate";
  checkedBy?: string;
}

export interface InspectionResult {
  inspectionId: string;
  capabilityId: string;
  finding: Known<string>;
  severity: "info" | "warn" | "fail";
}

export interface MediaManifest {
  manifestVersion: "1.0";
  standing: "derived_projection";
  artifact: ArtifactRef;
  parents: readonly ArtifactRef[];
  sourceEventIds: readonly string[];
  generation: Known<GenerationIdentity>;
  prompts: readonly PromptRoleRecord[];
  references: readonly ReferenceRoleRecord[];
  transformations: readonly TransformationRecord[];
  rights: RightsRecord;
  protectedRegions: readonly ProtectedRegionRef[];
  inspections: readonly InspectionResult[];
  recordedAt: Known<string>;
}

export interface MediaManifestInput {
  artifact: ArtifactRef;
  parents?: readonly ArtifactRef[];
  sourceEventIds: readonly string[];
  generation?: GenerationIdentity;
  prompts?: readonly PromptRoleRecord[];
  references?: readonly ReferenceRoleRecord[];
  transformations?: readonly TransformationRecord[];
  rights?: RightsRecord;
  protectedRegions?: readonly ProtectedRegionRef[];
  inspections?: readonly InspectionResult[];
  recordedAt?: string;
}

export function createMediaManifest(input: MediaManifestInput): MediaManifest {
  if (input.sourceEventIds.length === 0) {
    throw new Error("Media manifest must preserve source event lineage");
  }

  return {
    manifestVersion: "1.0",
    standing: "derived_projection",
    artifact: input.artifact,
    parents: [...(input.parents ?? [])],
    sourceEventIds: [...input.sourceEventIds],
    generation: input.generation
      ? known(input.generation)
      : unknown("no generation step recorded"),
    prompts: [...(input.prompts ?? [])],
    references: [...(input.references ?? [])],
    transformations: [...(input.transformations ?? [])].sort(
      (a, b) => a.step - b.step
    ),
    rights: input.rights ?? { standing: "unknown" },
    protectedRegions: [...(input.protectedRegions ?? [])],
    inspections: [...(input.inspections ?? [])],
    recordedAt: input.recordedAt
      ? known(input.recordedAt)
      : unknown("no timestamp supplied by caller"),
  };
}

export function serializeManifest(manifest: MediaManifest): string {
  return JSON.stringify(sortValue(manifest));
}

function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortValue);
  }

  if (value && typeof value === "object") {
    const source = value as Record<string, unknown>;
    return Object.keys(source)
      .sort()
      .reduce<Record<string, unknown>>((result, key) => {
        result[key] = sortValue(source[key]);
        return result;
      }, {});
  }

  return value;
}
