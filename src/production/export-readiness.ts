export interface ExportReadinessInput {
  unresolvedContinuityFindings: number;
  missingConsentScopes: number;
  unreviewedAssets: number;
  missingSourceLineage: number;
}

export interface ExportReadiness {
  ready: boolean;
  blockers: string[];
}

export function assessExportReadiness(
  input: ExportReadinessInput
): ExportReadiness {
  const blockers: string[] = [];

  if (input.unresolvedContinuityFindings > 0) blockers.push("continuity");
  if (input.missingConsentScopes > 0) blockers.push("consent");
  if (input.unreviewedAssets > 0) blockers.push("review");
  if (input.missingSourceLineage > 0) blockers.push("lineage");

  return { ready: blockers.length === 0, blockers };
}
