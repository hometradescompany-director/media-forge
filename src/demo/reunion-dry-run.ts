import type { RenderRequirement, ProviderCapabilityProfile } from "../adapters/render-plan.js";
import { planRenderProviders } from "../adapters/render-plan.js";
import { assessExportReadiness } from "../production/export-readiness.js";
import type { SynchronizedSceneRequest } from "../production/co-presence-planner.js";
import { planSynchronizedScenes } from "../production/co-presence-planner.js";
import type { ShotDependencyGraph } from "../production/shot-dependencies.js";
import { topologicalShotOrder } from "../production/shot-dependencies.js";

export interface ReunionDryRunInput {
  synchronizedScenes: readonly SynchronizedSceneRequest[];
  shotGraph: ShotDependencyGraph;
  renderRequirements: readonly RenderRequirement[];
  providers: readonly ProviderCapabilityProfile[];
}

export interface ReunionDryRunResult {
  scenePlan: ReturnType<typeof planSynchronizedScenes>;
  shotOrder: string[];
  renderPlan: ReturnType<typeof planRenderProviders>;
  exportReadiness: ReturnType<typeof assessExportReadiness>;
}

export function dryRunReunionProduction(
  input: ReunionDryRunInput
): ReunionDryRunResult {
  const scenePlan = planSynchronizedScenes(input.synchronizedScenes);
  const shotOrder = topologicalShotOrder(input.shotGraph);
  const renderPlan = planRenderProviders(
    input.renderRequirements,
    input.providers,
    {
      intendedUse: "commercial",
      allowExperimental: false,
    }
  );

  return {
    scenePlan,
    shotOrder,
    renderPlan,
    exportReadiness: assessExportReadiness({
      unresolvedContinuityFindings: 0,
      missingConsentScopes: 0,
      unreviewedAssets: 0,
      missingSourceLineage:
        renderPlan.unresolvedRequirementIds.length > 0 ? 1 : 0,
    }),
  };
}
