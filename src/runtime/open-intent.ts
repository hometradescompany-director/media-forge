import type { RealityEvent } from "../contracts.js";
import { RealityGraph } from "../reality-graph.js";
import type { IntentFrame } from "../intent/frame.js";
import type { WorldResolution } from "./intent-resolution.js";


export interface OpenIntentFrameRequest {
  id: string;
  worldId: string;
  sceneId: string;
  actorId: string;
  sourceText: string;
  sourceId: string;
}

/**
 * Turn unconstrained player language into a provenance-preserving intent frame
 * without pretending that the runtime already understands or can achieve it.
 *
 * This is the escape hatch from finite verb menus: any non-empty intent may
 * enter canon as a pursued endeavour, while actual world effects still require
 * resolver-supported evidence.
 */
export function frameOpenIntent(
  request: OpenIntentFrameRequest
): IntentFrame {
  const sourceText = request.sourceText.trim();
  if (!sourceText) {
    throw new Error("Open intent requires non-empty source text");
  }

  return {
    id: request.id,
    worldId: request.worldId,
    sceneId: request.sceneId,
    actorId: request.actorId,
    scope: "arc",
    sourceText,
    targets: [],
    goals: [{
      id: `goal:${request.id}:open`,
      predicate: "realize_open_intent",
      priority: "required",
      subjectId: request.actorId,
      arguments: { description: sourceText },
    }],
    methods: [],
    constraints: [],
    timing: [],
    directives: [],
    continuation: { mode: "advance" },
    provenance: {
      sourceType: "human",
      sourceId: request.sourceId,
    },
  };
}

export interface OpenIntentReceipt {
  intentEventId: string;
  endeavourEventId: string;
  pursuitEventId: string;
  endeavourNodeId: string;
}

export function preserveOpenIntent(
  graph: RealityGraph,
  intent: IntentFrame,
  resolution: WorldResolution,
  committedBy: string,
  at = "2026-09-20T00:00:00Z"
): OpenIntentReceipt {
  if (!committedBy.trim()) {
    throw new Error("Open intent preservation requires a human committer");
  }
  if (resolution.intentId !== intent.id) {
    throw new Error("Intent resolution does not belong to this intent");
  }
  if (resolution.status !== "blocked") {
    throw new Error("Only unresolved intent should enter the open-intent path");
  }

  const endeavourNodeId = `endeavour:${intent.id}`;
  const intentEventId = `event:open-intent:${intent.id}:${graph.events().length}`;
  const endeavourEventId = `event:open-endeavour:${intent.id}:${graph.events().length + 1}`;
  const pursuitEventId = `event:open-pursuit:${intent.id}:${graph.events().length + 2}`;

  const intentEvent: RealityEvent = {
    id: intentEventId,
    worldId: intent.worldId,
    occurredAt: at,
    recordedAt: at,
    provenance: {
      sourceType: "human",
      sourceId: committedBy,
      actorId: committedBy,
    },
    mutation: {
      type: "upsert_node",
      node: {
        id: `intent:${intent.id}`,
        kind: "event",
        name: `Unresolved intent: ${intent.sourceText}`,
        status: "canonical",
        attributes: {
          sceneId: intent.sceneId,
          actorId: intent.actorId,
          scope: intent.scope,
          sourceText: intent.sourceText,
          targets: structuredClone(intent.targets),
          goals: structuredClone(intent.goals),
          methods: structuredClone(intent.methods),
          constraints: structuredClone(intent.constraints),
          timing: structuredClone(intent.timing),
          directives: structuredClone(intent.directives),
          continuation: structuredClone(intent.continuation),
          interpretationProvenance: structuredClone(intent.provenance),
          resolutionStatus: "deferred",
          appliedRuleIds: [...resolution.appliedRuleIds],
          findings: structuredClone(resolution.findings),
          nonClaim:
            "Preserving an intent does not imply that its goals are possible, achieved, or supported by current world law.",
        },
        version: 1,
      },
    },
  };

  const endeavourEvent: RealityEvent = {
    id: endeavourEventId,
    worldId: intent.worldId,
    occurredAt: at,
    recordedAt: at,
    provenance: {
      sourceType: "human",
      sourceId: committedBy,
      actorId: committedBy,
    },
    mutation: {
      type: "upsert_node",
      node: {
        id: endeavourNodeId,
        kind: "endeavour",
        name: intent.sourceText,
        status: "canonical",
        attributes: {
          standing: "open",
          worldId: intent.worldId,
          actorId: intent.actorId,
          sourceIntentId: intent.id,
          sceneId: intent.sceneId,
          scope: intent.scope,
          targets: structuredClone(intent.targets),
          goals: structuredClone(intent.goals),
          methods: structuredClone(intent.methods),
          constraints: structuredClone(intent.constraints),
          timing: structuredClone(intent.timing),
          continuation: structuredClone(intent.continuation),
          unresolvedFindings: structuredClone(resolution.findings),
          evidenceBoundary:
            "This node records a pursued programme only. World effects require later resolver-supported events.",
        },
        version: 1,
      },
    },
  };

  const pursuitEvent: RealityEvent = {
    id: pursuitEventId,
    worldId: intent.worldId,
    occurredAt: at,
    recordedAt: at,
    provenance: {
      sourceType: "human",
      sourceId: committedBy,
      actorId: committedBy,
    },
    mutation: {
      type: "upsert_edge",
      edge: {
        id: `edge:pursues:${intent.actorId}:${endeavourNodeId}`,
        kind: "pursues",
        from: intent.actorId,
        to: endeavourNodeId,
        status: "canonical",
        attributes: {
          sourceIntentId: intent.id,
        },
      },
    },
  };

  graph.append(intentEvent);
  graph.append(endeavourEvent);
  graph.append(pursuitEvent);

  return {
    intentEventId,
    endeavourEventId,
    pursuitEventId,
    endeavourNodeId,
  };
}
