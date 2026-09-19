// Media Forge provider/model lifecycle.
// Product-owned execution truth lives here; Atlas receives only bounded observations.

export type MediaCapability =
  | "video.generate"
  | "image.generate"
  | "image.edit"
  | "audio.generate"
  | "audio.transcribe"
  | "realtime.control";

export type ProviderLifecycleStanding =
  | "available"
  | "deprecated"
  | "retired"
  | "unknown";

export type ProviderServiceHealth =
  | "healthy"
  | "degraded"
  | "unavailable"
  | "unknown";

export type ProviderRoutingStanding =
  | "eligible"
  | "caution"
  | "blocked"
  | "unknown";

export type ProviderReplacementRef =
  | { readonly kind: "known"; readonly modelRefs: readonly string[] }
  | { readonly kind: "unknown"; readonly reason: string }
  | { readonly kind: "not_applicable" };

export interface ProviderObservationSource {
  readonly kind:
    | "first_party_docs"
    | "provider_status"
    | "runtime_probe"
    | "operator"
    | "unknown";
  readonly ref: string;
}

export interface ProviderModelLifecycleObservation {
  readonly observationId: string;
  readonly providerId: string;
  readonly modelId: string;
  readonly apiRef?: string;
  readonly capabilities: readonly MediaCapability[];
  readonly standing: ProviderLifecycleStanding;
  /** Calendar date only. Exact shutdown time is not inferred when the provider does not publish one. */
  readonly scheduledEndDate?: string;
  readonly replacement: ProviderReplacementRef;
  readonly observedAt: string;
  readonly source: ProviderObservationSource;
}

export interface ProviderServiceHealthObservation {
  readonly observationId: string;
  readonly providerId: string;
  readonly standing: ProviderServiceHealth;
  readonly observedAt: string;
  readonly source: ProviderObservationSource;
  readonly detail?: string;
}

export interface ProviderRouteAssessment {
  readonly providerId: string;
  readonly modelId: string;
  readonly lifecycle: ProviderLifecycleStanding;
  readonly serviceHealth: ProviderServiceHealth;
  readonly routing: ProviderRoutingStanding;
  readonly migrationRequired: boolean;
  readonly causes: readonly string[];
  readonly lifecycleObservationId?: string;
  readonly healthObservationId?: string;
}

const LIFECYCLE = new Set<ProviderLifecycleStanding>([
  "available",
  "deprecated",
  "retired",
  "unknown",
]);
const HEALTH = new Set<ProviderServiceHealth>([
  "healthy",
  "degraded",
  "unavailable",
  "unknown",
]);

const nonEmpty = (value: string | undefined): value is string =>
  typeof value === "string" && value.trim().length > 0;

const validDate = (value: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value + "T00:00:00Z"));

const validTimestamp = (value: string): boolean =>
  nonEmpty(value) && !Number.isNaN(Date.parse(value));

export function validateProviderModelLifecycleObservation(
  observation: ProviderModelLifecycleObservation,
): string[] {
  const violations: string[] = [];
  if (!nonEmpty(observation.observationId)) violations.push("observationId must be non-empty.");
  if (!nonEmpty(observation.providerId)) violations.push("providerId must be non-empty.");
  if (!nonEmpty(observation.modelId)) violations.push("modelId must be non-empty.");
  if (!Array.isArray(observation.capabilities) || observation.capabilities.length === 0) {
    violations.push("capabilities must contain at least one media capability.");
  }
  if (!LIFECYCLE.has(observation.standing)) violations.push("unsupported lifecycle standing.");
  if (
    observation.scheduledEndDate !== undefined &&
    !validDate(observation.scheduledEndDate)
  ) {
    violations.push("scheduledEndDate must be YYYY-MM-DD when present.");
  }
  if (observation.replacement.kind === "known") {
    if (
      observation.replacement.modelRefs.length === 0 ||
      !observation.replacement.modelRefs.every(nonEmpty)
    ) {
      violations.push("known replacement must contain non-empty modelRefs.");
    }
  } else if (observation.replacement.kind === "unknown") {
    if (!nonEmpty(observation.replacement.reason)) {
      violations.push("unknown replacement must explain why it is unknown.");
    }
  }
  if (!validTimestamp(observation.observedAt)) violations.push("observedAt must be a timestamp.");
  if (!nonEmpty(observation.source.ref)) violations.push("source.ref must be non-empty.");
  return violations;
}

export function validateProviderServiceHealthObservation(
  observation: ProviderServiceHealthObservation,
): string[] {
  const violations: string[] = [];
  if (!nonEmpty(observation.observationId)) violations.push("observationId must be non-empty.");
  if (!nonEmpty(observation.providerId)) violations.push("providerId must be non-empty.");
  if (!HEALTH.has(observation.standing)) violations.push("unsupported service health standing.");
  if (!validTimestamp(observation.observedAt)) violations.push("observedAt must be a timestamp.");
  if (!nonEmpty(observation.source.ref)) violations.push("source.ref must be non-empty.");
  return violations;
}

function latestByObservedAt<T extends { readonly observedAt: string }>(
  observations: readonly T[],
): T | undefined {
  return observations
    .filter((observation) => validTimestamp(observation.observedAt))
    .slice()
    .sort((a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt))[0];
}

export function assessProviderRoute(args: {
  readonly providerId: string;
  readonly modelId: string;
  readonly onDate: string;
  readonly lifecycleObservations: readonly ProviderModelLifecycleObservation[];
  readonly healthObservations: readonly ProviderServiceHealthObservation[];
}): ProviderRouteAssessment {
  if (!validDate(args.onDate)) {
    throw new Error("onDate must be YYYY-MM-DD.");
  }

  const lifecycle = latestByObservedAt(
    args.lifecycleObservations.filter(
      (observation) =>
        observation.providerId === args.providerId &&
        observation.modelId === args.modelId,
    ),
  );
  const health = latestByObservedAt(
    args.healthObservations.filter(
      (observation) => observation.providerId === args.providerId,
    ),
  );

  const lifecycleStanding = lifecycle?.standing ?? "unknown";
  const serviceHealth = health?.standing ?? "unknown";
  const causes: string[] = [];
  const migrationRequired = lifecycleStanding === "deprecated";

  let routing: ProviderRoutingStanding = "eligible";

  if (lifecycleStanding === "retired") {
    routing = "blocked";
    causes.push("model_retired");
  } else if (
    lifecycleStanding === "deprecated" &&
    lifecycle?.scheduledEndDate &&
    args.onDate >= lifecycle.scheduledEndDate
  ) {
    routing = "blocked";
    causes.push("scheduled_shutdown_date_reached");
  } else if (serviceHealth === "unavailable") {
    routing = "blocked";
    causes.push("provider_service_unavailable");
  } else if (lifecycleStanding === "unknown" || serviceHealth === "unknown") {
    routing = "unknown";
    causes.push(
      lifecycleStanding === "unknown"
        ? "lifecycle_unknown"
        : "service_health_unknown",
    );
  } else if (
    lifecycleStanding === "deprecated" ||
    serviceHealth === "degraded"
  ) {
    routing = "caution";
    if (lifecycleStanding === "deprecated") causes.push("model_deprecated");
    if (serviceHealth === "degraded") causes.push("provider_service_degraded");
  }

  return {
    providerId: args.providerId,
    modelId: args.modelId,
    lifecycle: lifecycleStanding,
    serviceHealth,
    routing,
    migrationRequired,
    causes,
    ...(lifecycle ? { lifecycleObservationId: lifecycle.observationId } : {}),
    ...(health ? { healthObservationId: health.observationId } : {}),
  };
}

export interface ForgeProviderObservationV1 {
  readonly contract: "ForgeProviderObservation/v1";
  readonly producerSoftwareId: "world-weaver";
  readonly observationId: string;
  readonly providerRef: string;
  readonly modelRef: string;
  readonly capabilities: readonly MediaCapability[];
  readonly lifecycle: {
    readonly standing: ProviderLifecycleStanding;
    readonly scheduledEndDate?: string;
  };
  readonly serviceHealth: ProviderServiceHealth;
  readonly replacement: ProviderReplacementRef;
  readonly source: {
    readonly kind: ProviderObservationSource["kind"];
    readonly ref: string;
    readonly observedAt: string;
  };
  readonly privacy: {
    readonly containsRawMedia: false;
    readonly containsPromptText: false;
    readonly containsPii: false;
  };
  readonly grantsAuthority: false;
}

export function toAtlasProviderObservation(
  lifecycle: ProviderModelLifecycleObservation,
  health?: ProviderServiceHealthObservation,
): ForgeProviderObservationV1 {
  return {
    contract: "ForgeProviderObservation/v1",
    producerSoftwareId: "world-weaver",
    observationId: lifecycle.observationId,
    providerRef: lifecycle.providerId,
    modelRef: lifecycle.modelId,
    capabilities: lifecycle.capabilities,
    lifecycle: {
      standing: lifecycle.standing,
      ...(lifecycle.scheduledEndDate
        ? { scheduledEndDate: lifecycle.scheduledEndDate }
        : {}),
    },
    serviceHealth: health?.standing ?? "unknown",
    replacement: lifecycle.replacement,
    source: {
      kind: lifecycle.source.kind,
      ref: lifecycle.source.ref,
      observedAt: lifecycle.observedAt,
    },
    privacy: {
      containsRawMedia: false,
      containsPromptText: false,
      containsPii: false,
    },
    grantsAuthority: false,
  };
}

export const OPENAI_SORA_2_MODEL_IDS = [
  "sora-2",
  "sora-2-pro",
  "sora-2-2025-10-06",
  "sora-2-2025-12-08",
  "sora-2-pro-2025-10-06",
] as const;

const OPENAI_SORA_SOURCE =
  "https://developers.openai.com/api/docs/guides/video-generation";

export const OPENAI_SORA_2_DEPRECATION_OBSERVATIONS:
  readonly ProviderModelLifecycleObservation[] = OPENAI_SORA_2_MODEL_IDS.map(
  (modelId) => ({
    observationId: `provider-observation:openai:${modelId}:2026-09-20`,
    providerId: "openai",
    modelId,
    apiRef: "openai:videos-api",
    capabilities: ["video.generate"],
    standing: "deprecated",
    scheduledEndDate: "2026-09-24",
    replacement: {
      kind: "unknown",
      reason:
        "The first-party deprecation notice names the shutdown but does not name a successor video API/model.",
    },
    observedAt: "2026-09-20T00:00:00Z",
    source: {
      kind: "first_party_docs",
      ref: OPENAI_SORA_SOURCE,
    },
  }),
);
