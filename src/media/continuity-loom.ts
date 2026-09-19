export const CONTINUITY_LOOM_STANDING = "EXPERIMENTAL" as const;
export type ContinuityLoomStanding = typeof CONTINUITY_LOOM_STANDING;

export const CONTINUITY_LOOM_TAXONOMY_VERSION = "experimental-2026.09";

export type ContinuityAnchorId =
  | "character"
  | "world"
  | "motion"
  | "voice"
  | "style"
  | "provenance";

export const CONTINUITY_ANCHOR_IDS: readonly ContinuityAnchorId[] = [
  "character",
  "world",
  "motion",
  "voice",
  "style",
  "provenance",
];

export interface ContinuityReference {
  referenceId: string;
  role:
    | "identity"
    | "environment"
    | "motion"
    | "audio"
    | "style"
    | "evidence";
  mediaKind: "image" | "video" | "audio" | "music" | "document";
  locator?: string;
  note?: string;
}

export interface ContinuityAnchorBinding {
  anchor: ContinuityAnchorId;
  references: readonly ContinuityReference[];
}

export interface ContinuityLoom {
  loomId: string;
  standing: ContinuityLoomStanding;
  taxonomyVersion: string;
  bindings: readonly ContinuityAnchorBinding[];
}

export function createContinuityLoom(
  loomId: string,
  bindings: readonly ContinuityAnchorBinding[] = []
): ContinuityLoom {
  if (!loomId.trim()) {
    throw new Error("Continuity Loom must preserve identity");
  }

  return {
    loomId,
    standing: CONTINUITY_LOOM_STANDING,
    taxonomyVersion: CONTINUITY_LOOM_TAXONOMY_VERSION,
    bindings: CONTINUITY_ANCHOR_IDS.map(anchor => ({
      anchor,
      references: bindings
        .filter(binding => binding.anchor === anchor)
        .flatMap(binding => [...binding.references]),
    })),
  };
}

export function referencesForAnchor(
  loom: ContinuityLoom,
  anchor: ContinuityAnchorId
): readonly ContinuityReference[] {
  return loom.bindings.find(binding => binding.anchor === anchor)?.references ?? [];
}

export type ContinuityTranslator<T> = (loom: ContinuityLoom) => T;

export function translateLoom<T>(
  loom: ContinuityLoom,
  translator: ContinuityTranslator<T>
): T {
  return translator(loom);
}
