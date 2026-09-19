import {
  intersectAvailability,
  type PerformerAvailability,
  type TimeWindow,
} from "./availability.js";
import {
  validatePresenceRequirement,
  type PresenceRequirement,
} from "./presence.js";

export interface SynchronizedSceneRequest {
  sceneId: string;
  durationMinutes: number;
  humanPriority: number;
  presence: PresenceRequirement;
  availability: readonly PerformerAvailability[];
}

export interface SceneAllocation {
  sceneId: string;
  start: string;
  end: string;
  performerIds: readonly string[];
}

export type UnresolvedScheduleReason =
  | "missing_availability"
  | "no_common_window"
  | "window_too_short";

export interface UnresolvedScene {
  sceneId: string;
  reason: UnresolvedScheduleReason;
}

export interface SynchronizedScenePlan {
  allocations: SceneAllocation[];
  unresolved: UnresolvedScene[];
}

const millis = (value: string): number => Date.parse(value);

function slotFits(window: TimeWindow, durationMs: number): boolean {
  return millis(window.end) - millis(window.start) >= durationMs;
}

export function planSynchronizedScenes(
  requests: readonly SynchronizedSceneRequest[]
): SynchronizedScenePlan {
  const allocations: SceneAllocation[] = [];
  const unresolved: UnresolvedScene[] = [];

  const ordered = [...requests].sort(
    (a, b) => b.humanPriority - a.humanPriority || a.sceneId.localeCompare(b.sceneId)
  );

  for (const request of ordered) {
    validatePresenceRequirement(request.presence);

    if (request.durationMinutes <= 0) {
      throw new Error("Scene duration must be positive");
    }
    if (request.sceneId !== request.presence.sceneId) {
      throw new Error("Scene request and presence requirement must refer to the same scene");
    }

    const byPerformer = new Map(
      request.availability.map(entry => [entry.performerId, entry] as const)
    );
    const required = request.presence.requiredPerformerIds;
    const selected = required.map(id => byPerformer.get(id));

    if (selected.some(entry => entry === undefined)) {
      unresolved.push({ sceneId: request.sceneId, reason: "missing_availability" });
      continue;
    }

    const common = intersectAvailability(
      selected as PerformerAvailability[]
    );

    if (common.length === 0) {
      unresolved.push({ sceneId: request.sceneId, reason: "no_common_window" });
      continue;
    }

    const durationMs = request.durationMinutes * 60_000;
    const window = common.find(candidate => slotFits(candidate, durationMs));
    if (!window) {
      unresolved.push({ sceneId: request.sceneId, reason: "window_too_short" });
      continue;
    }

    const startMs = millis(window.start);
    allocations.push({
      sceneId: request.sceneId,
      start: new Date(startMs).toISOString(),
      end: new Date(startMs + durationMs).toISOString(),
      performerIds: [...required],
    });
  }

  return { allocations, unresolved };
}
