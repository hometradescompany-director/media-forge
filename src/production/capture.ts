export interface CaptureRecord {
  captureId: string;
  sceneId: string;
  performerIds: readonly string[];
  capturedAt: string;
  locationRef?: string;
  deviceRefs: readonly string[];
  sourceAssetIds: readonly string[];
  humanDirected: boolean;
}

export function validateCapture(record: CaptureRecord): void {
  if (!record.captureId.trim() || !record.sceneId.trim()) {
    throw new Error("Capture must preserve identity and scene");
  }
  if (!Number.isFinite(Date.parse(record.capturedAt))) {
    throw new Error("Capture timestamp must be valid");
  }
  if (new Set(record.performerIds).size !== record.performerIds.length) {
    throw new Error("Capture contains duplicate performer IDs");
  }
  if (record.sourceAssetIds.length === 0 || record.sourceAssetIds.some(id => typeof id !== "string" || !id.trim())) {
    throw new Error("Capture must preserve at least one source asset");
  }
  if (new Set(record.sourceAssetIds.map(id => id.trim())).size !== record.sourceAssetIds.length) {
    throw new Error("Capture contains duplicate source asset IDs");
  }
}

