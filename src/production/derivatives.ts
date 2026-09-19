export type DerivativeKind =
  | "edit"
  | "composite"
  | "cleanup"
  | "localization"
  | "synthetic_extension"
  | "reshoot_match";

export interface DerivativeRecord {
  assetId: string;
  kind: DerivativeKind;
  parentAssetIds: readonly string[];
  createdBy: string;
  createdAt: string;
  notes?: string;
}

export function validateDerivative(record: DerivativeRecord): void {
  if (record.parentAssetIds.length === 0) {
    throw new Error("Derivative must preserve parent asset lineage");
  }
  if (record.parentAssetIds.includes(record.assetId)) {
    throw new Error("Derivative cannot be its own parent");
  }
  if (!record.createdBy.trim()) {
    throw new Error("Derivative must preserve creator identity");
  }
}
