import type { CapabilityId } from "../media/capabilities.js";

export type ProviderAdapterStanding = "production" | "experimental" | "disabled";

export type CommercialUseStanding =
  | "permitted"
  | "non_commercial_only"
  | "separate_license_required"
  | "unknown";

export type CommercialUseEvidence =
  | {
      standing: Exclude<CommercialUseStanding, "unknown">;
      sourceRef: string;
      observedAt: string;
    }
  | {
      standing: "unknown";
      reason: string;
      observedAt?: string;
    };

export type ProviderRouteKind = "hosted_service" | "self_hosted";

export interface RenderRequirement {
  requirementId: string;
  capabilityIds: readonly CapabilityId[];
  inputAssetIds: readonly string[];
  outputKind: "image" | "video" | "audio" | "music";
  notes?: string;
}

export interface ProviderCapabilityProfile {
  providerId: string;
  modelId: string;
  routeKind: ProviderRouteKind;
  standing: ProviderAdapterStanding;
  capabilities: readonly CapabilityId[];
  commercialUse: CommercialUseEvidence;
}

export interface RenderRoutingPolicy {
  intendedUse: "commercial" | "non_commercial_research";
  allowExperimental: boolean;
}

export interface RenderPlanStep {
  requirementId: string;
  providerId: string;
  modelId: string;
  routeKind: ProviderRouteKind;
  adapterStanding: ProviderAdapterStanding;
  commercialUseStanding: CommercialUseStanding;
  capabilityIds: readonly CapabilityId[];
  inputAssetIds: readonly string[];
  outputKind: RenderRequirement["outputKind"];
}

export type RenderPlanRejectionReason =
  | "adapter_disabled"
  | "experimental_not_allowed"
  | "commercial_use_not_permitted"
  | "commercial_license_required"
  | "commercial_use_unknown"
  | "non_commercial_use_unknown";

export interface RenderPlanRejection {
  requirementId: string;
  providerId: string;
  modelId: string;
  reason: RenderPlanRejectionReason;
}

export interface RenderPlan {
  steps: RenderPlanStep[];
  unresolvedRequirementIds: string[];
  rejections: RenderPlanRejection[];
}

function policyRejection(
  provider: ProviderCapabilityProfile,
  policy: RenderRoutingPolicy
): RenderPlanRejectionReason | undefined {
  if (provider.standing === "disabled") return "adapter_disabled";
  if (provider.standing === "experimental" && !policy.allowExperimental) {
    return "experimental_not_allowed";
  }

  if (policy.intendedUse === "commercial") {
    switch (provider.commercialUse.standing) {
      case "permitted":
        return undefined;
      case "non_commercial_only":
        return "commercial_use_not_permitted";
      case "separate_license_required":
        return "commercial_license_required";
      case "unknown":
        return "commercial_use_unknown";
    }
  }

  if (provider.commercialUse.standing === "unknown") {
    return "non_commercial_use_unknown";
  }

  return undefined;
}

const adapterStandingRank: Record<ProviderAdapterStanding, number> = {
  production: 0,
  experimental: 1,
  disabled: 2,
};

export function planRenderProviders(
  requirements: readonly RenderRequirement[],
  providers: readonly ProviderCapabilityProfile[],
  policy: RenderRoutingPolicy
): RenderPlan {
  const steps: RenderPlanStep[] = [];
  const unresolvedRequirementIds: string[] = [];
  const rejections: RenderPlanRejection[] = [];

  for (const requirement of requirements) {
    const capableProviders = providers.filter(candidate =>
      requirement.capabilityIds.every(capability =>
        candidate.capabilities.includes(capability)
      )
    );

    const eligibleProviders = capableProviders
      .filter(candidate => {
        const reason = policyRejection(candidate, policy);
        if (!reason) return true;
        rejections.push({
          requirementId: requirement.requirementId,
          providerId: candidate.providerId,
          modelId: candidate.modelId,
          reason,
        });
        return false;
      })
      .sort((a, b) =>
        adapterStandingRank[a.standing] - adapterStandingRank[b.standing] ||
        a.providerId.localeCompare(b.providerId) ||
        a.modelId.localeCompare(b.modelId)
      );

    const provider = eligibleProviders[0];

    if (!provider) {
      unresolvedRequirementIds.push(requirement.requirementId);
      continue;
    }

    steps.push({
      requirementId: requirement.requirementId,
      providerId: provider.providerId,
      modelId: provider.modelId,
      routeKind: provider.routeKind,
      adapterStanding: provider.standing,
      commercialUseStanding: provider.commercialUse.standing,
      capabilityIds: [...requirement.capabilityIds],
      inputAssetIds: [...requirement.inputAssetIds],
      outputKind: requirement.outputKind,
    });
  }

  return { steps, unresolvedRequirementIds, rejections };
}
