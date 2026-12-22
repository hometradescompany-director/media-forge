import type { RealityEvent } from "../contracts.js";
import { RealityGraph } from "../reality-graph.js";
import { replayRealityEvents } from "./replay.js";
import {
  PERSONHOOD_AXES, PERSONHOOD_GENOME, projectPersonhoodGenome,
  type PersonhoodAxis, type PersonhoodGenomeProjection,
} from "./personhood-genome.js";

export const GAME_GENOME_INHERITANCE = "GameGenomeInheritance/v1" as const;
export type GameInstanceKind = "palace" | "world";
export interface GameGenomeInstance {
  kind: GameInstanceKind;
  worldId: string;
  subjectId: string;
  graph: RealityGraph;
}

/**
 * Private source-world grant. It must be committed by the trusted source writer
 * after the owner consents to the exact assessment IDs and destination.
 * Neither this object nor a claimed actor ID authenticates a real user.
 */
export interface GameGenomeGrant {
  contract: typeof GAME_GENOME_INHERITANCE;
  transferRef: string;
  sourceKind: GameInstanceKind;
  sourceSubjectId: string;
  destinationKind: GameInstanceKind;
  destinationWorldId: string;
  destinationSubjectId: string;
  expiresAt: string;
  assessments: readonly { axis: PersonhoodAxis; assessmentEventId: string }[];
}

export interface GameGenomeInheritanceResult {
  contract: typeof GAME_GENOME_INHERITANCE;
  transferRef: string;
  inheritedAxes: readonly PersonhoodAxis[];
  destinationEvidenceEventId: string;
  destinationAssessmentEventIds: readonly string[];
  projection: PersonhoodGenomeProjection;
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function validAxis(value: unknown): value is PersonhoodAxis {
  return PERSONHOOD_AXES.some(axis => axis === value);
}
function validKind(value: unknown): value is GameInstanceKind {
  return value === "palace" || value === "world";
}
function assertInstance(instance: GameGenomeInstance): void {
  if (!validKind(instance.kind) || !instance.worldId.trim() || !instance.subjectId.trim() ||
      instance.graph.events().some(event => event.worldId !== instance.worldId)) {
    throw new Error("Genome instance must have one identified world and subject");
  }
  const world = instance.graph.node(instance.worldId);
  const subject = instance.graph.node(instance.subjectId);
  if (world?.kind !== "world" || world.status !== "canonical" ||
      subject?.kind !== "character" || subject.status !== "canonical") {
    throw new Error("Genome instance must have canonical world and subject");
  }
}

/** Opt-in local Palace seed. No storage, device collection or public multiplayer is started. */
export function createPalaceGenomeInstance(
  worldId: string, subjectId: string, sourceId: string, at: string
): GameGenomeInstance {
  if (!worldId.trim() || !subjectId.trim() || worldId === subjectId ||
      !sourceId.trim() || !Number.isFinite(Date.parse(at))) {
    throw new Error("Palace seed requires distinct identities, provenance and valid time");
  }
  const graph = new RealityGraph();
  for (const [id, kind] of [[worldId, "world"], [subjectId, "character"]] as const) {
    graph.append({
      id: "seed:palace:" + kind, worldId, occurredAt: at, recordedAt: at,
      provenance: { sourceType: "human", sourceId },
      mutation: { type: "upsert_node", node: {
        id, kind, name: kind === "world" ? "Private Palace" : "Palace character",
        status: "canonical", version: 1, attributes: {},
      }},
    });
  }
  return { kind: "palace", worldId, subjectId, graph };
}

/** Both instance kinds project the same four-axis contract from their own history. */
export function projectGameInstanceGenome(instance: GameGenomeInstance): PersonhoodGenomeProjection {
  assertInstance(instance);
  return projectPersonhoodGenome(instance.graph, instance.worldId, instance.subjectId);
}

/**
 * In-process resolver seam, not a network endpoint. The trusted caller owns
 * both graph handles, authenticates real owners and enforces access/consent.
 * A receiving-world resolver explicitly commits a one-time, seed-only transfer.
 * The source graph and private assets/event IDs never enter the destination.
 * Conflicting existing assessments must be reconciled separately, not overwritten.
 */
export function inheritGameGenome(
  source: GameGenomeInstance,
  destination: GameGenomeInstance,
  grantEventId: string,
  committedBy: string,
  at: string
): GameGenomeInheritanceResult {
  assertInstance(source);
  assertInstance(destination);
  if (source.kind === destination.kind || source.graph === destination.graph ||
      source.worldId === destination.worldId) {
    throw new Error("Inheritance requires separate Palace and World histories");
  }
  if (!committedBy.trim() || !Number.isFinite(Date.parse(at))) {
    throw new Error("Inheritance requires an identified receiving resolver and valid time");
  }
  const sourceEvents = source.graph.events();
  const grantIndex = sourceEvents.findIndex(event => event.id === grantEventId);
  const grant = sourceEvents[grantIndex];
  const mutation = grant?.mutation;
  if (!grant || mutation?.type !== "upsert_node" || mutation.node.kind !== "event" ||
      mutation.node.status !== "canonical" || mutation.node.version !== 1 ||
      grant.provenance.sourceType !== "human" || grant.provenance.actorId !== source.subjectId ||
      !grant.provenance.sourceId.trim() ||
      source.graph.node(mutation.node.id)?.status !== "canonical" ||
      source.graph.node(mutation.node.id)?.version !== 1) {
    throw new Error("Missing active owner-confirmed inheritance grant");
  }
  const g = mutation.node.attributes.gameGenomeGrant;
  if (!record(g) || g.contract !== GAME_GENOME_INHERITANCE ||
      typeof g.transferRef !== "string" || !/^[A-Za-z0-9_-]{16,100}$/.test(g.transferRef) ||
      g.sourceKind !== source.kind || g.sourceSubjectId !== source.subjectId ||
      g.destinationKind !== destination.kind || g.destinationWorldId !== destination.worldId ||
      g.destinationSubjectId !== destination.subjectId ||
      typeof g.expiresAt !== "string" ||
      !Number.isFinite(Date.parse(g.expiresAt)) ||
      !Number.isFinite(Date.parse(grant.occurredAt)) ||
      Date.parse(at) < Date.parse(grant.occurredAt) ||
      Date.parse(at) >= Date.parse(g.expiresAt) ||
      !Array.isArray(g.assessments) || g.assessments.length === 0 ||
      g.assessments.length > PERSONHOOD_AXES.length) {
    throw new Error("Inheritance grant scope or expiry is invalid");
  }

  const atGrant = projectPersonhoodGenome(
    replayRealityEvents(sourceEvents.slice(0, grantIndex)), source.worldId, source.subjectId
  );
  const current = projectGameInstanceGenome(source);
  const existing = projectGameInstanceGenome(destination);
  const selected = new Map<PersonhoodAxis, number>();
  for (const entry of g.assessments as unknown[]) {
    if (!record(entry) || !validAxis(entry.axis) || selected.has(entry.axis) ||
        typeof entry.assessmentEventId !== "string") {
      throw new Error("Inheritance grant must specify distinct assessed axes");
    }
    const oldReading = atGrant.axes[entry.axis];
    const reading = current.axes[entry.axis];
    if (!oldReading || !reading || oldReading.assessmentEventId !== entry.assessmentEventId ||
        reading.assessmentEventId !== entry.assessmentEventId) {
      throw new Error("Inheritance grant must refer to a current, previously assessed axis");
    }
    if (existing.axes[entry.axis] !== null) {
      throw new Error("Inheritance cannot overwrite a destination assessment");
    }
    selected.set(entry.axis, reading.level);
  }

  const transferRef = g.transferRef;
  const evidenceId = "event:genome-inheritance:" + transferRef;
  if (destination.graph.events().some(event => event.id === evidenceId)) {
    throw new Error("Inheritance reference is already used in destination");
  }
  const inheritedAxes = PERSONHOOD_AXES.filter(axis => selected.has(axis));
  function localEvent(id: string, name: string, attributes: Record<string, unknown>): RealityEvent {
    return {
      id, worldId: destination.worldId, occurredAt: at, recordedAt: at,
      provenance: { sourceType: "system", sourceId: GAME_GENOME_INHERITANCE, actorId: committedBy },
      mutation: { type: "upsert_node", node: {
        id: "node:" + id, name, kind: "event", status: "canonical", version: 1, attributes,
      }},
    };
  }
  // Only the consented coordinates and opaque, one-time witness reference cross.
  // Private author identity, raw evidence, source node IDs, assets, and tier/XP
  // are not serialized into the destination event history.
  const evidence = localEvent(evidenceId, "Consented game genome inheritance", {
    subjectId: destination.subjectId,
    gameGenomeInheritance: {
      contract: GAME_GENOME_INHERITANCE, transferRef, sourceKind: source.kind,
      destinationKind: destination.kind, axes: inheritedAxes,
    },
  });
  const assessmentEvents = inheritedAxes.map(axis => localEvent(
    evidenceId + ":" + axis, "Inherited " + axis, {
      personhoodAssessment: {
        contract: PERSONHOOD_GENOME, subjectId: destination.subjectId,
        axis, level: selected.get(axis)!, evidenceEventIds: [evidenceId],
      },
    }
  ));
  const events = [evidence, ...assessmentEvents];
  // Preflight the entire append against a detached replay before touching canon.
  const proposed = replayRealityEvents([...destination.graph.events(), ...events]);
  const projection = projectPersonhoodGenome(proposed, destination.worldId, destination.subjectId);
  for (const axis of inheritedAxes) {
    if (projection.axes[axis]?.level !== selected.get(axis)) {
      throw new Error("Inheritance did not project the consented coordinate");
    }
  }
  for (const event of events) destination.graph.append(event);
  return {
    contract: GAME_GENOME_INHERITANCE, transferRef, inheritedAxes,
    destinationEvidenceEventId: evidenceId,
    destinationAssessmentEventIds: assessmentEvents.map(event => event.id),
    projection,
  };
}
