import type { PresenceRequirement } from "./presence.js";
import type { HumanReview } from "./review.js";

export interface ReunionProductionPackage {
  packageId: string;
  projectId: string;
  presenceRequirements: readonly PresenceRequirement[];
  approvedSceneIds: readonly string[];
  reviewRefs: readonly Pick<
    HumanReview,
    "reviewId" | "subjectId" | "decision"
  >[];
  continuityEventIds: readonly string[];
  generatedAt: string;
}

export function validateReunionPackage(
  value: ReunionProductionPackage
): void {
  if (!value.packageId.trim() || !value.projectId.trim()) {
    throw new Error(
      "Reunion package must preserve package and project identity"
    );
  }

  if (value.presenceRequirements.length === 0) {
    throw new Error(
      "Reunion package must declare human-presence requirements"
    );
  }

  if (value.continuityEventIds.length === 0) {
    throw new Error(
      "Reunion package must preserve continuity event references"
    );
  }

  if (!Number.isFinite(Date.parse(value.generatedAt))) {
    throw new Error("Reunion package must preserve a valid generation time");
  }
}
