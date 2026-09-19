/**
 * MediaManifest — derivative provenance model.
 *
 * Deterministic and pure: constructing a manifest performs no I/O, reads no
 * clock and no randomness. All timestamps/ids are supplied by the caller.
 * Absences are typed, never guessed. No pixel data and no prompt text is
 * required to be stored here.
 */

import type { MediaKind } from "./capabilities";

/** Typed absence: we distinguish "not applicable" from "unknown". */
export type Known<T> =
  | { state: "known"; value: T }
  | { state: "unknown"; reason?: string }
  | { state: "not_applicable" };

export const unknown = (reason?: string): Known<never> => ({
  state: "unknown",
  ...(reason ? { reason } : {}),
});
export const notApplicable = (): Known<never> => ({ state: "not_applicable" });
export const known = <T>(value: T): Known<T> => ({ state: "known", value });

export interface ArtifactRef {
  artifactId: string;
  mediaKind: MediaKind;
  /** Opaque locator (storage key, URN). Never inline bytes. */
  locator?: string;
}

export interface GenerationIdentity {
  providerId: string;
  vendor: string;
  modelId: string;
  /** True only when Forge actually executed a provider call. */
  executed: boolean;
}

/** Prompt/reference roles without requiring prompt text to be public. */
export interface PromptRoleRecord {
  role: "instruction" | "negative" | "style" | "continuity" | "system";
  /** Optional digest so a prompt can be proven identical without disclosure. */
  digest?: string;
  /** Only present when the operator explicitly chose to publish the text. */
  disclosedText?: string;
}

export interface ReferenceRoleRecord {
  role: "first_frame" | "last_frame" | "identity" | "environment" | "audio" | "style";
  referenceId: string;
  mediaKind: MediaKind | "document";
}

export interface TransformationRecord {
  step: number;
  operation: string;
  /** Forge capability id, when the step maps to one. */
  capabilityId?: string;
  inputs: string[];
  output: string;
  note?: string;
}

export interface SceneLinearMetadata {
  workingSpace: "ACEScg";
  container: "OpenEXR";
  bitDepth?: 16 | 32;
  colorTransform?: string;
}

export interface AudioSampleMetadata {
  sampleRateHz?: number;
  channels?: number;
  bitDepth?: number;
  loudnessLufs?: number;
}

export interface OutputMetadata {
  codec: Known<string>;
  container: Known<string>;
  width?: number;
  height?: number;
  durationSeconds?: number;
  frameRate?: number;
  sceneLinear: Known<SceneLinearMetadata>;
  audio: Known<AudioSampleMetadata>;
}

/** C2PA state is recorded, not produced: no c2pa tooling is bundled. */
export interface ProvenanceSidecar {
  sidecarId: string;
  /** Digest of the sidecar, computed elsewhere and supplied here. */
  digestRef: Known<string>;
  digestAlgorithm?: string;
  c2paState: "absent" | "present_unverified" | "verified" | "invalid" | "unknown";
  c2paVersion?: string;
  /** Tool that produced/checked it, for external floor checks. */
  toolName?: string;
  toolVersion?: string;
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
  /** Reference only — no pixel data lives in the manifest. */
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
  artifact: ArtifactRef;
  parents: ArtifactRef[];
  generation: Known<GenerationIdentity>;
  prompts: PromptRoleRecord[];
  references: ReferenceRoleRecord[];
  transformations: TransformationRecord[];
  output: OutputMetadata;
  sidecars: ProvenanceSidecar[];
  rights: RightsRecord;
  protectedRegions: ProtectedRegionRef[];
  inspections: InspectionResult[];
  /** Caller-supplied; the model never reads a clock. */
  recordedAt: Known<string>;
}

export interface MediaManifestInput {
  artifact: ArtifactRef;
  parents?: ArtifactRef[];
  generation?: GenerationIdentity;
  prompts?: PromptRoleRecord[];
  references?: ReferenceRoleRecord[];
  transformations?: TransformationRecord[];
  output?: Partial<OutputMetadata>;
  sidecars?: ProvenanceSidecar[];
  rights?: RightsRecord;
  protectedRegions?: ProtectedRegionRef[];
  inspections?: InspectionResult[];
  recordedAt?: string;
}

export function createMediaManifest(input: MediaManifestInput): MediaManifest {
  return {
    manifestVersion: "1.0",
    artifact: input.artifact,
    parents: input.parents ?? [],
    generation: input.generation ? known(input.generation) : unknown("no generation step recorded"),
    prompts: input.prompts ?? [],
    references: input.references ?? [],
    transformations: [...(input.transformations ?? [])].sort((a, b) => a.step - b.step),
    output: {
      codec: input.output?.codec ?? unknown("codec not reported"),
      container: input.output?.container ?? unknown("container not reported"),
      ...(input.output?.width !== undefined ? { width: input.output.width } : {}),
      ...(input.output?.height !== undefined ? { height: input.output.height } : {}),
      ...(input.output?.durationSeconds !== undefined
        ? { durationSeconds: input.output.durationSeconds }
        : {}),
      ...(input.output?.frameRate !== undefined ? { frameRate: input.output.frameRate } : {}),
      sceneLinear: input.output?.sceneLinear ?? notApplicable(),
      audio: input.output?.audio ?? notApplicable(),
    },
    sidecars: input.sidecars ?? [],
    // Rights standing is explicit: absent rights data is "unknown", never assumed.
    rights: input.rights ?? { standing: "unknown" },
    protectedRegions: input.protectedRegions ?? [],
    inspections: input.inspections ?? [],
    recordedAt: input.recordedAt
      ? known(input.recordedAt)
      : unknown("no timestamp supplied by caller"),
  };
}

/** Stable serialisation for digesting/diffing. Key order is deterministic. */
export function serializeManifest(manifest: MediaManifest): string {
  return JSON.stringify(sortValue(manifest));
}

function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortValue);
  if (value && typeof value === "object") {
    const source = value as Record<string, unknown>;
    return Object.keys(source)
      .sort()
      .reduce<Record<string, unknown>>((acc, key) => {
        acc[key] = sortValue(source[key]);
        return acc;
      }, {});
  }
  return value;
}

/**
 * The handoff payload Forge emits toward the trust/security boundary.
 * Forge describes evidence; it does not enforce or verify trust here.
 */
export interface IntegrityHandoff {
  artifactId: string;
  parentIds: string[];
  transformationCount: number;
  sidecarDigests: Known<string>[];
  rightsStanding: RightsStanding;
  protectedRegionStatuses: ProtectedRegionRef["integrityStatus"][];
  manifestDigestRef: Known<string>;
}

export function buildIntegrityHandoff(
  manifest: MediaManifest,
  manifestDigestRef?: string,
): IntegrityHandoff {
  return {
    artifactId: manifest.artifact.artifactId,
    parentIds: manifest.parents.map((p) => p.artifactId),
    transformationCount: manifest.transformations.length,
    sidecarDigests: manifest.sidecars.map((s) => s.digestRef),
    rightsStanding: manifest.rights.standing,
    protectedRegionStatuses: manifest.protectedRegions.map((r) => r.integrityStatus),
    manifestDigestRef: manifestDigestRef
      ? known(manifestDigestRef)
      : unknown("digest computed outside Forge"),
  };
}