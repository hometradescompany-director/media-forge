export type MediaKind = "image" | "video" | "audio" | "music";

export type CapabilityDomain =
  | "image"
  | "video"
  | "audio"
  | "music"
  | "inspection"
  | "mastering";

export type CapabilityId =
  | "image.generate"
  | "image.edit.masked"
  | "image.upscale"
  | "video.generate"
  | "video.extend"
  | "video.interpolate.firstLastFrame"
  | "video.constrain.startEndFrame"
  | "video.draft.lowRes"
  | "video.upscale.highRes"
  | "audio.generate"
  | "music.generate"
  | "music.control.durationStructure"
  | "music.conditioning.textImage"
  | "music.output.stereo"
  | "reference.multimodalContinuity"
  | "inspect.longVideoUnderstanding"
  | "inspect.regionPreservation"
  | "master.sceneLinear.acescg"
  | "master.container.openexr"
  | "master.provenance.sidecar";

export interface CapabilityDefinition {
  id: CapabilityId;
  domain: CapabilityDomain;
  label: string;
  description: string;
  produces: readonly MediaKind[];
}

const capability = (
  id: CapabilityId,
  domain: CapabilityDomain,
  label: string,
  description: string,
  produces: readonly MediaKind[]
): CapabilityDefinition => ({ id, domain, label, description, produces });

export const CAPABILITIES: Record<CapabilityId, CapabilityDefinition> = {
  "image.generate": capability("image.generate", "image", "Image generation", "Produce a still image from prompt and/or reference input.", ["image"]),
  "image.edit.masked": capability("image.edit.masked", "image", "Masked image edit", "Edit inside a region while leaving regions outside the mask untouched.", ["image"]),
  "image.upscale": capability("image.upscale", "image", "Image upscale", "Increase resolution of an existing still image.", ["image"]),
  "video.generate": capability("video.generate", "video", "Video generation", "Produce a moving-image clip from prompt and/or references.", ["video"]),
  "video.extend": capability("video.extend", "video", "Video extension", "Continue an existing clip beyond its current end.", ["video"]),
  "video.interpolate.firstLastFrame": capability("video.interpolate.firstLastFrame", "video", "First/last frame interpolation", "Generate motion between supplied first and last frames.", ["video"]),
  "video.constrain.startEndFrame": capability("video.constrain.startEndFrame", "video", "Start/end constrained generation", "Generate a clip constrained to begin and end on supplied frames.", ["video"]),
  "video.draft.lowRes": capability("video.draft.lowRes", "video", "Low-resolution draft", "Produce a fast draft pass before a master pass.", ["video"]),
  "video.upscale.highRes": capability("video.upscale.highRes", "video", "High-resolution upscale", "Raise a draft or finished clip to delivery resolution.", ["video"]),
  "audio.generate": capability("audio.generate", "audio", "Audio generation", "Produce non-musical audio content.", ["audio"]),
  "music.generate": capability("music.generate", "music", "Music generation", "Produce a musical performance or cue.", ["music"]),
  "music.control.durationStructure": capability("music.control.durationStructure", "music", "Duration and structure control", "Control the length and sectional structure of a cue.", ["music"]),
  "music.conditioning.textImage": capability("music.conditioning.textImage", "music", "Text and image conditioning", "Condition a musical result on text and image references.", ["music"]),
  "music.output.stereo": capability("music.output.stereo", "music", "Stereo output", "Deliver a two-channel stereo mix.", ["music"]),
  "reference.multimodalContinuity": capability("reference.multimodalContinuity", "video", "Multimodal continuity references", "Accept image, video and audio references to hold continuity across shots.", ["image", "video", "audio"]),
  "inspect.longVideoUnderstanding": capability("inspect.longVideoUnderstanding", "inspection", "Long-video understanding", "Inspect long-form footage without treating the inspector as a renderer.", []),
  "inspect.regionPreservation": capability("inspect.regionPreservation", "inspection", "Protected region inspection", "Report whether MUST_PRESERVE regions survived a transformation.", []),
  "master.sceneLinear.acescg": capability("master.sceneLinear.acescg", "mastering", "Scene-linear ACEScg mastering", "Deliver scene-linear imagery in the ACEScg working space.", ["image", "video"]),
  "master.container.openexr": capability("master.container.openexr", "mastering", "OpenEXR container", "Deliver frames in an OpenEXR container.", ["image", "video"]),
  "master.provenance.sidecar": capability("master.provenance.sidecar", "mastering", "Provenance sidecar output", "Emit a provenance sidecar whose existence and digest can be recorded by Media Forge.", []),
};

export function isInspectionCapability(id: CapabilityId): boolean {
  return CAPABILITIES[id].domain === "inspection";
}

export function isRenderCapability(id: CapabilityId): boolean {
  return CAPABILITIES[id].produces.length > 0;
}
