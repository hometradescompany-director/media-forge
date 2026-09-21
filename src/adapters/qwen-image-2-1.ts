import type { ProviderCapabilityProfile } from "./render-plan.js";

/**
 * Self-hosted Qwen-Image-2.1 benchmark profile.
 *
 * The model is intentionally EXPERIMENTAL. The first-party Qwen Research
 * License observed on 2026-09-22 permits non-commercial research/evaluation
 * and requires a separate licence for commercial use. A separately licensed
 * hosted route, if one exists later, must be represented as a distinct route
 * with its own evidence rather than inheriting this standing.
 */
export const QWEN_IMAGE_2_1_SELF_HOSTED_PROFILE = {
  providerId: "qwen",
  modelId: "Qwen/Qwen-Image-2.1",
  routeKind: "self_hosted",
  standing: "experimental",
  capabilities: ["image.generate", "image.edit.masked"],
  commercialUse: {
    standing: "separate_license_required",
    sourceRef: "https://github.com/QwenLM/Qwen-Image-2.1/blob/main/LICENSE",
    observedAt: "2026-09-22T00:00:00Z",
  },
} satisfies ProviderCapabilityProfile;
