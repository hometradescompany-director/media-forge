export type PresenceMode =
  | "ensemble_required"
  | "co_presence_preferred"
  | "async_allowed";

export interface PresenceRequirement {
  sceneId: string;
  mode: PresenceMode;
  requiredPerformerIds: readonly string[];
  reason: string;
  declaredBy: string;
}

export function validatePresenceRequirement(
  requirement: PresenceRequirement
): void {
  if (!requirement.sceneId.trim()) {
    throw new Error("Presence requirement must name a scene");
  }
  if (!requirement.reason.trim()) {
    throw new Error("Presence requirement must preserve a human-authored reason");
  }
  if (!requirement.declaredBy.trim()) {
    throw new Error("Presence requirement must record who declared it");
  }

  const unique = new Set(requirement.requiredPerformerIds);
  if (unique.size !== requirement.requiredPerformerIds.length) {
    throw new Error("Presence requirement contains duplicate performer IDs");
  }

  if (
    requirement.mode === "ensemble_required" &&
    requirement.requiredPerformerIds.length < 2
  ) {
    throw new Error("Ensemble-required scenes need at least two performers");
  }
}

export function missingRequiredPerformers(
  requirement: PresenceRequirement,
  presentPerformerIds: readonly string[]
): string[] {
  validatePresenceRequirement(requirement);
  const present = new Set(presentPerformerIds);
  return requirement.requiredPerformerIds.filter(id => !present.has(id));
}

export function allowsAsynchronousCapture(
  requirement: PresenceRequirement,
  presentPerformerIds: readonly string[]
): boolean {
  validatePresenceRequirement(requirement);
  if (requirement.mode !== "ensemble_required") {
    return true;
  }
  return missingRequiredPerformers(requirement, presentPerformerIds).length === 0;
}
