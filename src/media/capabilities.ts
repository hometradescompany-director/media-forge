/**
 * Provider-neutral media capability model.
 *
 * Forge owns this vocabulary. No provider is canonical; every provider entry is
 * a translation target described in Forge's own terms. Nothing here performs a
 * network call — provider integration is opt-in and unconfigured in this pass.
 */

export type MediaKind = "image" | "video" | "audio" | "music";

/** Broad functional families a capability belongs to. */
export type CapabilityDomain = "image" | "video" | "audio" | "music" | "inspection" | "mastering";

/**
 * Forge's canonical capability identifiers. Provider feature names are mapped
 * onto these, never the other way round.
 */
export type CapabilityId =
  // image
  | "image.generate"
  | "image.edit.masked"
  | "image.upscale"
  // video
  | "video.generate"
  | "video.extend"
  | "video.interpolate.firstLastFrame"
  | "video.constrain.startEndFrame"
  | "video.draft.lowRes"
  | "video.upscale.highRes"
  // audio / music
  | "audio.generate"
  | "music.generate"
  | "music.control.durationStructure"
  | "music.conditioning.textImage"
  | "music.output.stereo"
  // continuity references
  | "reference.multimodalContinuity"
  // inspection (never a renderer)
  | "inspect.longVideoUnderstanding"
  | "inspect.regionPreservation"
  // mastering
  | "master.sceneLinear.acescg"
  | "master.container.openexr"
  | "master.provenance.sidecar";

export interface CapabilityDefinition {
  id: CapabilityId;
  domain: CapabilityDomain;
  label: string;
  /** Describes what Forge means by this capability, provider-independently. */
  description: string;
  /** Media kinds this capability can produce. Inspection produces none. */
  produces: MediaKind[];
}

export const CAPABILITIES: Record<CapabilityId, CapabilityDefinition> = {
  "image.generate": {
    id: "image.generate",
    domain: "image",
    label: "Image generation",
    description: "Produce a still image from prompt and/or reference input.",
    produces: ["image"],
  },
  "image.edit.masked": {
    id: "image.edit.masked",
    domain: "image",
    label: "Masked image edit",
    description: "Edit inside a region while leaving regions outside the mask untouched.",
    produces: ["image"],
  },
  "image.upscale": {
    id: "image.upscale",
    domain: "image",
    label: "Image upscale",
    description: "Increase resolution of an existing still image.",
    produces: ["image"],
  },
  "video.generate": {
    id: "video.generate",
    domain: "video",
    label: "Video generation",
    description: "Produce a moving-image clip from prompt and/or references.",
    produces: ["video"],
  },
  "video.extend": {
    id: "video.extend",
    domain: "video",
    label: "Video extension",
    description: "Continue an existing clip beyond its current end.",
    produces: ["video"],
  },
  "video.interpolate.firstLastFrame": {
    id: "video.interpolate.firstLastFrame",
    domain: "video",
    label: "First/last frame interpolation",
    description: "Generate motion between a supplied first and last frame.",
    produces: ["video"],
  },
  "video.constrain.startEndFrame": {
    id: "video.constrain.startEndFrame",
    domain: "video",
    label: "Start/end frame constrained generation",
    description: "Generate a clip constrained to begin and end on supplied frames.",
    produces: ["video"],
  },
  "video.draft.lowRes": {
    id: "video.draft.lowRes",
    domain: "video",
    label: "Low-resolution draft",
    description: "Cheap, fast draft pass intended to precede a master pass.",
    produces: ["video"],
  },
  "video.upscale.highRes": {
    id: "video.upscale.highRes",
    domain: "video",
    label: "High-resolution / 4K upscale",
    description: "Raise a draft or finished clip to a delivery resolution.",
    produces: ["video"],
  },
  "audio.generate": {
    id: "audio.generate",
    domain: "audio",
    label: "Audio generation",
    description: "Produce non-musical audio content.",
    produces: ["audio"],
  },
  "music.generate": {
    id: "music.generate",
    domain: "music",
    label: "Music generation",
    description: "Produce a musical performance or cue.",
    produces: ["music"],
  },
  "music.control.durationStructure": {
    id: "music.control.durationStructure",
    domain: "music",
    label: "Duration & structure control",
    description: "Control the length and sectional structure of a cue.",
    produces: ["music"],
  },
  "music.conditioning.textImage": {
    id: "music.conditioning.textImage",
    domain: "music",
    label: "Text + image conditioning",
    description: "Condition a musical result on text and image references.",
    produces: ["music"],
  },
  "music.output.stereo": {
    id: "music.output.stereo",
    domain: "music",
    label: "Stereo output",
    description: "Deliver a two-channel stereo mix.",
    produces: ["music"],
  },
  "reference.multimodalContinuity": {
    id: "reference.multimodalContinuity",
    domain: "video",
    label: "Multimodal continuity references",
    description:
      "Accept image, video and audio references to hold continuity across shots. Provider-specific reference counts and formats are translation details, not part of this interface.",
    produces: ["image", "video", "audio"],
  },
  "inspect.longVideoUnderstanding": {
    id: "inspect.longVideoUnderstanding",
    domain: "inspection",
    label: "Long-video understanding",
    description:
      "Read and reason about long-form footage. Inspection only — never used as a renderer.",
    produces: [],
  },
  "inspect.regionPreservation": {
    id: "inspect.regionPreservation",
    domain: "inspection",
    label: "Protected region inspection",
    description: "Report whether MUST_PRESERVE regions survived a transformation. Inspection only.",
    produces: [],
  },
  "master.sceneLinear.acescg": {
    id: "master.sceneLinear.acescg",
    domain: "mastering",
    label: "Scene-linear ACEScg mastering",
    description: "Deliver scene-linear imagery in the ACEScg working space.",
    produces: ["image", "video"],
  },
  "master.container.openexr": {
    id: "master.container.openexr",
    domain: "mastering",
    label: "OpenEXR container",
    description: "Deliver frames in an OpenEXR container.",
    produces: ["image", "video"],
  },
  "master.provenance.sidecar": {
    id: "master.provenance.sidecar",
    domain: "mastering",
    label: "Provenance sidecar output",
    description:
      "Emit a provenance sidecar alongside the artifact. Forge records the sidecar's existence and digest; it does not enforce trust.",
    produces: [],
  },
};

export const INSPECTION_CAPABILITIES: CapabilityId[] = Object.values(CAPABILITIES)
  .filter((c) => c.domain === "inspection")
  .map((c) => c.id);

export function isInspectionCapability(id: CapabilityId): boolean {
  return CAPABILITIES[id].domain === "inspection";
}

export function isRenderCapability(id: CapabilityId): boolean {
  return CAPABILITIES[id].produces.length > 0;
}