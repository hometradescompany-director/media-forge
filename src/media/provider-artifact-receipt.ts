import {
  createMediaManifest,
  type ArtifactRef,
  type MediaManifest,
} from "./manifest.js";

export const FORGE_PROVIDER_ARTIFACT_RECEIPT =
  "ForgeProviderArtifactReceipt/v1" as const;

export interface ForgeProviderArtifactReceiptV1 {
  readonly contract: typeof FORGE_PROVIDER_ARTIFACT_RECEIPT;
  readonly standing: "source_record";
  readonly requestId: string;
  readonly providerRef: string;
  readonly vendor: string;
  readonly modelRef: string;
  readonly providerExecutionRef: string;
  readonly artifact: ArtifactRef;
  readonly parentArtifacts: readonly ArtifactRef[];
  readonly sourceEventIds: readonly string[];
  readonly evidenceReceiptIds: readonly string[];
  readonly observedAt: string;
  readonly grantsAuthority: false;
  readonly canonImplication: "none";
}

function nonBlank(value: string, field: string): string {
  const normalized = value.trim();
  if (!normalized) throw new Error(field + " must be non-empty");
  return normalized;
}

function refs(values: readonly string[], field: string): readonly string[] {
  return Object.freeze(
    values.map((value, index) => nonBlank(value, field + "[" + index + "]"))
  );
}

function validTime(value: string, field: string): void {
  if (!Number.isFinite(Date.parse(value))) {
    throw new Error(field + " must be a valid ISO-8601 value");
  }
}

export function createProviderArtifactReceipt(input: {
  readonly requestId: string;
  readonly providerRef: string;
  readonly vendor: string;
  readonly modelRef: string;
  readonly providerExecutionRef: string;
  readonly artifact: ArtifactRef;
  readonly parentArtifacts?: readonly ArtifactRef[];
  readonly sourceEventIds: readonly string[];
  readonly evidenceReceiptIds: readonly string[];
  readonly observedAt: string;
}): ForgeProviderArtifactReceiptV1 {
  if (input.sourceEventIds.length === 0) {
    throw new Error("provider artifact receipt must preserve source event lineage");
  }
  if (input.evidenceReceiptIds.length === 0) {
    throw new Error("provider artifact receipt requires execution evidence");
  }

  validTime(input.observedAt, "observedAt");
  nonBlank(input.artifact.artifactId, "artifact.artifactId");

  return Object.freeze({
    contract: FORGE_PROVIDER_ARTIFACT_RECEIPT,
    standing: "source_record",
    requestId: nonBlank(input.requestId, "requestId"),
    providerRef: nonBlank(input.providerRef, "providerRef"),
    vendor: nonBlank(input.vendor, "vendor"),
    modelRef: nonBlank(input.modelRef, "modelRef"),
    providerExecutionRef: nonBlank(
      input.providerExecutionRef,
      "providerExecutionRef"
    ),
    artifact: Object.freeze({ ...input.artifact }),
    parentArtifacts: Object.freeze(
      (input.parentArtifacts ?? []).map(artifact => Object.freeze({ ...artifact }))
    ),
    sourceEventIds: refs(input.sourceEventIds, "sourceEventIds"),
    evidenceReceiptIds: refs(input.evidenceReceiptIds, "evidenceReceiptIds"),
    observedAt: input.observedAt,
    grantsAuthority: false,
    canonImplication: "none",
  });
}

export function manifestFromProviderArtifactReceipt(
  receipt: ForgeProviderArtifactReceiptV1
): MediaManifest {
  return createMediaManifest({
    artifact: receipt.artifact,
    parents: receipt.parentArtifacts,
    sourceEventIds: receipt.sourceEventIds,
    generation: {
      providerId: receipt.providerRef,
      vendor: receipt.vendor,
      modelId: receipt.modelRef,
      executed: true,
    },
    recordedAt: receipt.observedAt,
  });
}
