import type { ForgeComputeWorkloadHandoffV1 } from "./compute-workload-handoff.js";

export const FORGE_SWARM_COMPUTE_PROJECTION =
  "ForgeSwarmComputeProjection/v1" as const;

export type SwarmCompatibleAcceleratorClass =
  | "gpu"
  | "tpu"
  | "npu"
  | "cpu"
  | "other";

/**
 * Structural projection matching the current Swarm Home
 * ComputePlacementWorkload consumer shape.
 *
 * Media Forge does not own that downstream contract. This type exists only
 * to make the boundary explicit and testable on the Forge side.
 */
export interface SwarmCompatibleComputePlacementWorkload {
  readonly workloadRef: string;
  readonly capabilityRef: string;
  readonly artifactRefs: readonly string[];
  readonly acceptedAccelerators: readonly SwarmCompatibleAcceleratorClass[];
  readonly minimumMemoryBytes?: number;
  readonly maximumQueueDepth?: number;
  readonly maximumStartLatencyMs?: number;
}

export interface ForgeSwarmComputeProjectionV1 {
  readonly contract: typeof FORGE_SWARM_COMPUTE_PROJECTION;
  readonly sourceForgeHandoffId: string;
  readonly sourceMediaHandoffId: string;
  readonly worldId: string;
  readonly workload: SwarmCompatibleComputePlacementWorkload;
  readonly grantsAuthority: false;
}

function positiveInteger(value: number, field: string): number {
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(field + " must be a positive integer");
  }
  return value;
}

function nonNegativeInteger(value: number, field: string): number {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(field + " must be a non-negative integer");
  }
  return value;
}

export function projectSwarmComputeWorkload(input: {
  readonly handoff: ForgeComputeWorkloadHandoffV1;
  readonly acceptedAccelerators: readonly SwarmCompatibleAcceleratorClass[];
  readonly minimumMemoryBytes?: number;
  readonly maximumQueueDepth?: number;
  readonly maximumStartLatencyMs?: number;
}): ForgeSwarmComputeProjectionV1 {
  if (input.handoff.capabilityRefs.length !== 1) {
    throw new Error(
      "first Swarm compute projection requires exactly one capability ref"
    );
  }
  if (input.acceptedAccelerators.length === 0) {
    throw new Error("acceptedAccelerators must not be empty");
  }

  const capabilityRef = input.handoff.capabilityRefs[0];
  if (!capabilityRef) {
    throw new Error("Swarm compute projection requires a capability ref");
  }

  const workload: SwarmCompatibleComputePlacementWorkload = Object.freeze({
    workloadRef: input.handoff.handoffId,
    capabilityRef,
    artifactRefs: Object.freeze([...input.handoff.inputArtifactRefs]),
    acceptedAccelerators: Object.freeze([...input.acceptedAccelerators]),
    ...(input.minimumMemoryBytes !== undefined
      ? {
          minimumMemoryBytes: positiveInteger(
            input.minimumMemoryBytes,
            "minimumMemoryBytes"
          ),
        }
      : {}),
    ...(input.maximumQueueDepth !== undefined
      ? {
          maximumQueueDepth: nonNegativeInteger(
            input.maximumQueueDepth,
            "maximumQueueDepth"
          ),
        }
      : {}),
    ...(input.maximumStartLatencyMs !== undefined
      ? {
          maximumStartLatencyMs: nonNegativeInteger(
            input.maximumStartLatencyMs,
            "maximumStartLatencyMs"
          ),
        }
      : {}),
  });

  return Object.freeze({
    contract: FORGE_SWARM_COMPUTE_PROJECTION,
    sourceForgeHandoffId: input.handoff.handoffId,
    sourceMediaHandoffId: input.handoff.sourceMediaHandoffId,
    worldId: input.handoff.worldId,
    workload,
    grantsAuthority: false,
  });
}
