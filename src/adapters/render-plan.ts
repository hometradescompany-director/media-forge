import type { CapabilityId } from "../media/capabilities.js";

export interface RenderRequirement {
  requirementId: string;
  capabilityIds: readonly CapabilityId[];
  inputAssetIds: readonly string[];
  outputKind: "image" | "video" | "audio" | "music";
  notes?: string;
}

export interface ProviderCapabilityProfile {
  providerId: string;
  capabilities: readonly CapabilityId[];
}

export interface RenderPlanStep {
  requirementId: string;
  providerId: string;
  capabilityIds: readonly CapabilityId[];
  inputAssetIds: readonly string[];
  outputKind: RenderRequirement["outputKind"];
}

export interface RenderPlan {
  steps: RenderPlanStep[];
  unresolvedRequirementIds: string[];
}

export function planRenderProviders(
  requirements: readonly RenderRequirement[],
  providers: readonly ProviderCapabilityProfile[]
): RenderPlan {
  const steps: RenderPlanStep[] = [];
  const unresolvedRequirementIds: string[] = [];

  for (const requirement of requirements) {
    const provider = providers
      .filter(candidate =>
        requirement.capabilityIds.every(capability =>
          candidate.capabilities.includes(capability)
        )
      )
      .sort((a, b) => a.providerId.localeCompare(b.providerId))[0];

    if (!provider) {
      unresolvedRequirementIds.push(requirement.requirementId);
      continue;
    }

    steps.push({
      requirementId: requirement.requirementId,
      providerId: provider.providerId,
      capabilityIds: [...requirement.capabilityIds],
      inputAssetIds: [...requirement.inputAssetIds],
      outputKind: requirement.outputKind,
    });
  }

  return { steps, unresolvedRequirementIds };
}
