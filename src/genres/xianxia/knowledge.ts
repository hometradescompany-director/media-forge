import type { RealityEvent } from "../../contracts.js";
import type { XianxiaAgencySession } from "./agency.js";
import { projectionFrontier, type XianxiaProjectionTurn } from "./projection-boundary.js";

export const KNOWLEDGE_OBSERVATION = "XianxiaKnowledgeObservation/v1" as const;
type KnowledgeField = "realm" | "qi" | "standing";
export interface XianxiaKnowledgeFact {
  subjectId: string;
  field: KnowledgeField;
  value: string | number;
  observedVersion: number;
  sourceEventId: string;
  observationEventId: string;
}
export interface XianxiaKnowledgeProjection {
  standing: "derived_knowledge";
  canMutateCanon: false;
  observerId: string;
  sceneId: string;
  facts: readonly XianxiaKnowledgeFact[];
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function field(value: unknown): value is KnowledgeField {
  return value === "realm" || value === "qi" || value === "standing";
}
function safeValue(key: KnowledgeField, value: unknown): value is string | number {
  return key === "realm"
    ? typeof value === "string" && value.length > 0 && value.length <= 80
    : typeof value === "number" && Number.isFinite(value);
}

/**
 * Only canonical, scene-scoped observation events disclose information about
 * other characters. The event points to the exact canonical subject version
 * available when observed; later mutations never retroactively update knowledge.
 * The graph writer is trusted; this projector grants no write or access authority.
 */
export function projectXianxiaKnowledge(
  session: XianxiaAgencySession,
  turn: XianxiaProjectionTurn
): XianxiaKnowledgeProjection {
  const frontier = projectionFrontier(session, turn);
  const observerId = session.ids.protagonistId;
  const sceneId = turn.packet.sceneId;
  const latest = new Map<string, RealityEvent>();
  const facts = new Map<string, XianxiaKnowledgeFact>();
  for (const event of frontier.graph.events()) {
    if (event.worldId !== session.worldId) continue;
    const mutation = event.mutation;
    if (mutation.type === "supersede_node") {
      latest.delete(mutation.nodeId);
      continue;
    }
    if (mutation.type !== "upsert_node") continue;
    const node = mutation.node;
    latest.set(node.id, event);
    if (node.kind !== "event" || node.status !== "canonical") continue;
    const observation = node.attributes.knowledgeObservation;
    if (!record(observation) || observation.contract !== KNOWLEDGE_OBSERVATION ||
        observation.observerId !== observerId || observation.sceneId !== sceneId ||
        typeof observation.subjectId !== "string" || observation.subjectId === observerId ||
        !field(observation.field) || typeof observation.sourceEventId !== "string") continue;
    const source = latest.get(observation.subjectId);
    if (!source || source.id !== observation.sourceEventId ||
        source.mutation.type !== "upsert_node") continue;
    const subject = source.mutation.node;
    const value = subject.attributes[observation.field];
    if (subject.kind !== "character" || subject.status !== "canonical" ||
        !safeValue(observation.field, value)) continue;
    const fact: XianxiaKnowledgeFact = {
      subjectId: subject.id, field: observation.field, value, observedVersion: subject.version,
      sourceEventId: source.id, observationEventId: event.id,
    };
    facts.set(JSON.stringify([subject.id, observation.field]), fact);
  }
  return {
    standing: "derived_knowledge", canMutateCanon: false, observerId, sceneId,
    facts: [...facts.values()],
  };
}

/** Narration gets only explicitly observed values, never raw provenance or hidden attributes. */
export function knowledgeNarratorFacts(projection: XianxiaKnowledgeProjection): string[] {
  const subjects = new Map<string, number>();
  return projection.facts.map(fact => {
    if (!subjects.has(fact.subjectId)) subjects.set(fact.subjectId, subjects.size + 1);
    return `Observed character ${subjects.get(fact.subjectId)} — ${fact.field}: ${fact.value} (last observed)`;
  });
}
