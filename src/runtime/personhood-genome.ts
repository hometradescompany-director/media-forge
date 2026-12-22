import type { RealityEvent } from "../contracts.js";
import type { RealityGraph } from "../reality-graph.js";

export const PERSONHOOD_GENOME = "PersonhoodGenome/v1" as const;
export const PERSONHOOD_AXES = ["maturity", "wisdom", "capability", "compassion"] as const;
export type PersonhoodAxis = typeof PERSONHOOD_AXES[number];

export interface AxisAssessment {
  contract: typeof PERSONHOOD_GENOME;
  subjectId: string;
  axis: PersonhoodAxis;
  level: number;
  evidenceEventIds: readonly string[];
}

export interface AxisReading {
  level: number;
  assessmentEventId: string;
  evidenceEventIds: readonly string[];
}

export interface PersonhoodGenomeProjection {
  contract: typeof PERSONHOOD_GENOME;
  worldId: string;
  subjectId: string;
  axes: Readonly<Record<PersonhoodAxis, AxisReading | null>>;
  canMutateCanon: false;
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function isAxis(value: unknown): value is PersonhoodAxis {
  return typeof value === "string" && PERSONHOOD_AXES.some(axis => axis === value);
}
function isTick(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function subjectEvidence(event: RealityEvent, subjectId: string): boolean {
  const mutation = event.mutation;
  if (mutation.type !== "upsert_node" || mutation.node.status !== "canonical") return false;
  const node = mutation.node;
  if (node.kind === "character") return node.id === subjectId;
  if (node.kind !== "event" || node.attributes.personhoodAssessment !== undefined) return false;
  return node.attributes.actorId === subjectId || node.attributes.subjectId === subjectId;
}

/**
 * Trusted world resolvers can commit independent assessments as canonical event
 * nodes (version 1). This projection is read-only: no implicit XP, ageing,
 * automatic cross-axis advancement, authority grants, or private-world export.
 * Null is unassessed, not zero. Append corrections as new assessment events.
 */
export function projectPersonhoodGenome(
  graph: RealityGraph,
  worldId: string,
  subjectId: string
): PersonhoodGenomeProjection {
  const axes: Record<PersonhoodAxis, AxisReading | null> = {
    maturity: null, wisdom: null, capability: null, compassion: null,
  };
  const seen = new Map<string, RealityEvent>();
  const active = new Map<string, RealityEvent>();
  const receipts: Array<{ nodeId: string; axis: PersonhoodAxis; reading: AxisReading }> = [];
  for (const event of graph.events()) {
    if (event.worldId !== worldId) continue;
    const m = event.mutation;
    if (m.type === "supersede_node") active.delete(m.nodeId);
    if (m.type === "upsert_node") {
      const node = m.node;
      active.set(node.id, event);
      const a = node.attributes.personhoodAssessment;
      const subject = active.get(subjectId)?.mutation;
      if (node.kind === "event" && node.status === "canonical" && node.version === 1 &&
          subject?.type === "upsert_node" && subject.node.kind === "character" &&
          subject.node.status === "canonical" &&
          record(a) && a.contract === PERSONHOOD_GENOME && a.subjectId === subjectId &&
          isAxis(a.axis) && isTick(a.level) &&
          Array.isArray(a.evidenceEventIds) && a.evidenceEventIds.length > 0 &&
          a.evidenceEventIds.every((id: unknown) =>
            typeof id === "string" && seen.has(id) && subjectEvidence(seen.get(id)!, subjectId)) &&
          new Set(a.evidenceEventIds).size === a.evidenceEventIds.length) {
        receipts.push({
          nodeId: node.id,
          axis: a.axis,
          reading: { level: a.level, assessmentEventId: event.id, evidenceEventIds: [...a.evidenceEventIds] },
        });
      }
    }
    seen.set(event.id, event);
  }
  const subject = active.get(subjectId)?.mutation;
  if (subject?.type === "upsert_node" && subject.node.kind === "character" &&
      subject.node.status === "canonical") {
    for (const receipt of receipts) {
      // Once superseded or rewritten, an old receipt is not a current assessment.
      if (active.get(receipt.nodeId)?.id === receipt.reading.assessmentEventId) {
        axes[receipt.axis] = receipt.reading;
      }
    }
  }
  return { contract: PERSONHOOD_GENOME, worldId, subjectId, axes, canMutateCanon: false };
}

export interface MiddleWayContext {
  evidence: "sufficient" | "insufficient";
  urgentProtectiveNeed: boolean;
  /** Monotonic world tick, not a real-world or wall-clock timestamp. */
  now: number;
  incubation: { openedAt: number; reviewAt: number } | null;
}

export type MiddleWayDisposition = "protect_now" | "decide" | "incubate" | "review_required";

/**
 * A bounded advisory rule, not an action resolver or authority grant.
 * A deadline requires a fresh judgment, not an automatic choice or extension.
 */
export function evaluateMiddleWay(context: MiddleWayContext): MiddleWayDisposition {
  if (context.urgentProtectiveNeed === true) return "protect_now";
  if (!isTick(context.now)) throw new Error("Middle Way requires a nonnegative world tick");
  if (context.evidence === "sufficient") return "decide";
  if (context.evidence !== "insufficient") throw new Error("Unknown evidence standing");
  const window = context.incubation;
  if (!window || !isTick(window.openedAt) || !isTick(window.reviewAt) ||
      window.openedAt > context.now || window.reviewAt <= window.openedAt ||
      context.now >= window.reviewAt) return "review_required";
  return "incubate";
}
