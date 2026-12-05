import type { RealityEvent, RealityNode } from "../contracts.js";
import { RealityGraph } from "../reality-graph.js";

export interface EndeavourCapabilitySpec {
  id: string;
  name: string;
  threshold: number;
  attributes?: Readonly<Record<string, unknown>>;
}

export interface EndeavourEvidenceRequest {
  endeavourNodeId: string;
  actorId: string;
  sourceEventIds: readonly string[];
  evidenceStrength: number;
  summary: string;
  committedBy: string;
  capability?: EndeavourCapabilitySpec;
  at?: string;
}

export interface EndeavourProgressReceipt {
  evidenceEventId: string;
  evidenceNodeId: string;
  supportEdgeEventId: string;
  endeavourEventId: string;
  evidenceScore: number;
  capabilityEventId?: string;
  capabilityNodeId?: string;
}

function numberAttr(node: RealityNode, key: string): number {
  const value = node.attributes[key];
  return typeof value === "number" ? value : 0;
}

function stringArrayAttr(node: RealityNode, key: string): string[] {
  const value = node.attributes[key];
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

export function recordEndeavourEvidence(
  graph: RealityGraph,
  request: EndeavourEvidenceRequest
): EndeavourProgressReceipt {
  const endeavour = graph.node(request.endeavourNodeId);
  if (!endeavour || endeavour.kind !== "endeavour") {
    throw new Error("Endeavour evidence requires a canonical endeavour node");
  }

  if (!request.committedBy.trim()) {
    throw new Error("Endeavour evidence requires an attributed committer");
  }

  if (endeavour.attributes.actorId !== request.actorId) {
    throw new Error("Endeavour evidence actor does not own this pursuit");
  }

  if (endeavour.attributes.standing !== "open") {
    throw new Error("Only open endeavours may receive new evidence");
  }

  if (
    !Number.isFinite(request.evidenceStrength) ||
    request.evidenceStrength <= 0
  ) {
    throw new Error("Endeavour evidence strength must be a positive number");
  }

  const summary = request.summary.trim();
  if (!summary) {
    throw new Error("Endeavour evidence requires a non-empty summary");
  }

  if (request.sourceEventIds.length === 0) {
    throw new Error("Endeavour evidence must cite at least one source event");
  }

  if (new Set(request.sourceEventIds).size !== request.sourceEventIds.length) {
    throw new Error("Endeavour evidence source events must be unique");
  }

  const eventIds = new Set(graph.events().map(event => event.id));
  for (const sourceEventId of request.sourceEventIds) {
    if (!eventIds.has(sourceEventId)) {
      throw new Error(
        `Endeavour evidence references missing source event: ${sourceEventId}`
      );
    }
  }

  const priorSources = new Set(
    stringArrayAttr(endeavour, "consumedEvidenceEventIds")
  );
  const duplicateSources = request.sourceEventIds.filter(id => priorSources.has(id));
  if (duplicateSources.length > 0) {
    throw new Error(
      `Endeavour evidence source already consumed: ${duplicateSources.join(", ")}`
    );
  }

  const capability = request.capability;
  if (
    capability &&
    (!Number.isFinite(capability.threshold) || capability.threshold <= 0)
  ) {
    throw new Error("Capability threshold must be a positive number");
  }

  const at = request.at ?? "2026-09-22T00:00:00Z";
  const eventIndex = graph.events().length;
  const evidenceNodeId =
    `evidence:${request.endeavourNodeId}:${eventIndex}`;
  const evidenceEventId =
    `event:endeavour-evidence:${request.endeavourNodeId}:${eventIndex}`;

  const evidenceEvent: RealityEvent = {
    id: evidenceEventId,
    worldId: String(endeavour.attributes.worldId ?? graph.snapshot().nodes.find(
      node => node.kind === "world"
    )?.id ?? ""),
    occurredAt: at,
    recordedAt: at,
    provenance: {
      sourceType: "human",
      sourceId: request.committedBy,
      actorId: request.committedBy,
    },
    mutation: {
      type: "upsert_node",
      node: {
        id: evidenceNodeId,
        kind: "event",
        name: summary,
        status: "canonical",
        attributes: {
          evidenceFor: request.endeavourNodeId,
          evidenceStrength: request.evidenceStrength,
          sourceEventIds: [...request.sourceEventIds],
        },
        version: 1,
      },
    },
  };

  if (!evidenceEvent.worldId) {
    throw new Error("Endeavour evidence cannot resolve a world id");
  }

  graph.append(evidenceEvent);

  const supportEdgeEventId =
    `event:endeavour-support:${request.endeavourNodeId}:${graph.events().length}`;
  graph.append({
    id: supportEdgeEventId,
    worldId: evidenceEvent.worldId,
    occurredAt: at,
    recordedAt: at,
    provenance: {
      sourceType: "system",
      sourceId: "endeavour-progression/v1",
      actorId: request.committedBy,
    },
    mutation: {
      type: "upsert_edge",
      edge: {
        id: `edge:supports:${evidenceNodeId}:${request.endeavourNodeId}`,
        kind: "supports",
        from: evidenceNodeId,
        to: request.endeavourNodeId,
        status: "canonical",
        attributes: {
          sourceEventIds: [...request.sourceEventIds],
        },
      },
    },
  });

  const evidenceScore =
    numberAttr(endeavour, "evidenceScore") + request.evidenceStrength;
  const consumedEvidenceEventIds = [
    ...priorSources,
    ...request.sourceEventIds,
  ];
  const evidenceNodeIds = [
    ...stringArrayAttr(endeavour, "evidenceNodeIds"),
    evidenceNodeId,
  ];

  const endeavourEventId =
    `event:endeavour-progress:${request.endeavourNodeId}:${graph.events().length}`;
  graph.append({
    id: endeavourEventId,
    worldId: evidenceEvent.worldId,
    occurredAt: at,
    recordedAt: at,
    provenance: {
      sourceType: "system",
      sourceId: "endeavour-progression/v1",
      actorId: request.committedBy,
    },
    mutation: {
      type: "upsert_node",
      node: {
        ...endeavour,
        status: "canonical",
        attributes: {
          ...endeavour.attributes,
          evidenceScore,
          evidenceCount: evidenceNodeIds.length,
          evidenceNodeIds,
          consumedEvidenceEventIds,
          lastEvidenceSummary: summary,
        },
        version: endeavour.version + 1,
      },
    },
  });

  let capabilityEventId: string | undefined;
  let capabilityNodeId: string | undefined;

  if (
    capability &&
    evidenceScore >= capability.threshold &&
    !graph.node(capability.id)
  ) {
    capabilityEventId =
      `event:capability-emergence:${capability.id}:${graph.events().length}`;
    capabilityNodeId = capability.id;

    graph.append({
      id: capabilityEventId,
      worldId: evidenceEvent.worldId,
      occurredAt: at,
      recordedAt: at,
      provenance: {
        sourceType: "system",
        sourceId: "endeavour-progression/v1",
        actorId: request.committedBy,
      },
      mutation: {
        type: "upsert_node",
        node: {
          id: capability.id,
          kind: "capability",
          name: capability.name,
          status: "canonical",
          attributes: {
            actorId: request.actorId,
            sourceEndeavourId: request.endeavourNodeId,
            evidenceScore,
            threshold: capability.threshold,
            evidenceNodeIds,
            ...capability.attributes,
          },
          version: 1,
        },
      },
    });
  }

  return {
    evidenceEventId,
    evidenceNodeId,
    supportEdgeEventId,
    endeavourEventId,
    evidenceScore,
    ...(capabilityEventId ? { capabilityEventId } : {}),
    ...(capabilityNodeId ? { capabilityNodeId } : {}),
  };
}
