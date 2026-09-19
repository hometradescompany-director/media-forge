/**
 * Continuity Loom — EXPERIMENTAL.
 *
 * The six anchors below are a CURRENT EXPERIMENTAL taxonomy. They are NOT
 * product canon, and nothing in Forge may present, persist or infer them as
 * canonical. The standing field is a literal type so a value of "canonical"
 * cannot be constructed anywhere in the codebase.
 */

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

export const CONTINUITY_ANCHOR_IDS: ContinuityAnchorId[] = [
  "character",
  "world",
  "motion",
  "voice",
  "style",
  "provenance",
];

export interface ContinuityAnchorDefinition {
  id: ContinuityAnchorId;
  label: string;
  description: string;
  standing: ContinuityLoomStanding;
}

function anchor(
  id: ContinuityAnchorId,
  label: string,
  description: string,
): ContinuityAnchorDefinition {
  return { id, label, description, standing: CONTINUITY_LOOM_STANDING };
}

export const CONTINUITY_ANCHORS: Record<ContinuityAnchorId, ContinuityAnchorDefinition> = {
  character: anchor(
    "character",
    "Character",
    "Who persists across shots: likeness, wardrobe, bearing.",
  ),
  world: anchor("world", "World", "Where it persists: place, architecture, era, light."),
  motion: anchor(
    "motion",
    "Motion",
    "How movement persists: camera behaviour, pacing, physical logic.",
  ),
  voice: anchor("voice", "Voice", "How it sounds: timbre, delivery, language, musical identity."),
  style: anchor("style", "Style", "How it is rendered: palette, grain, lensing, graphic language."),
  provenance: anchor(
    "provenance",
    "Provenance",
    "What travels with it: source lineage, sidecars, declared rights.",
  ),
};

/** A single reference bound to an anchor. Multiple references per anchor are supported. */
export interface ContinuityReference {
  referenceId: string;
  /** Forge-side role, not a provider parameter name. */
  role: "identity" | "environment" | "motion" | "audio" | "style" | "evidence";
  mediaKind: "image" | "video" | "audio" | "music" | "document";
  /** Opaque pointer; never inline media, never prompt text. */
  locator?: string;
  note?: string;
}

export interface ContinuityAnchorBinding {
  anchor: ContinuityAnchorId;
  references: ContinuityReference[];
}

export interface ContinuityLoom {
  loomId: string;
  standing: ContinuityLoomStanding;
  taxonomyVersion: string;
  bindings: ContinuityAnchorBinding[];
}

export function createContinuityLoom(
  loomId: string,
  bindings: ContinuityAnchorBinding[] = [],
): ContinuityLoom {
  return {
    loomId,
    standing: CONTINUITY_LOOM_STANDING,
    taxonomyVersion: CONTINUITY_LOOM_TAXONOMY_VERSION,
    bindings: CONTINUITY_ANCHOR_IDS.map((id) => ({
      anchor: id,
      references: bindings.filter((b) => b.anchor === id).flatMap((b) => b.references),
    })),
  };
}

export function referencesForAnchor(
  loom: ContinuityLoom,
  anchorId: ContinuityAnchorId,
): ContinuityReference[] {
  return loom.bindings.find((b) => b.anchor === anchorId)?.references ?? [];
}

/**
 * Provider-specific translation lives OUTSIDE the core model. A translator is
 * supplied by an adapter; the loom itself never learns provider vocabulary.
 */
export type ContinuityTranslator<T> = (loom: ContinuityLoom) => T;

export function translateLoom<T>(loom: ContinuityLoom, translator: ContinuityTranslator<T>): T {
  return translator(loom);
}