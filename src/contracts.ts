export type RealityNodeKind =
  | "world"
  | "character"
  | "location"
  | "faction"
  | "object"
  | "rule"
  | "event"
  | "scene"
  | "shot"
  | "asset"
  | "endeavour"
  | "capability";

export type RealityEdgeKind =
  | "contains"
  | "located_in"
  | "member_of"
  | "causes"
  | "precedes"
  | "contradicts"
  | "resolves"
  | "appears_in"
  | "represented_by"
  | "depends_on"
  | "pursues"
  | "supports";

export type TruthStatus =
  | "canonical"
  | "candidate"
  | "observed"
  | "generated"
  | "superseded";

export interface RealityNode {
  id: string;
  kind: RealityNodeKind;
  name: string;
  status: TruthStatus;
  attributes: Record<string, unknown>;
  version: number;
}

export interface RealityEdge {
  id: string;
  kind: RealityEdgeKind;
  from: string;
  to: string;
  status: TruthStatus;
  attributes?: Record<string, unknown>;
}

export interface ProvenanceRef {
  sourceType: "human" | "model" | "import" | "capture" | "production" | "system";
  sourceId: string;
  actorId?: string;
}

export type RealityMutation =
  | { type: "upsert_node"; node: RealityNode }
  | { type: "upsert_edge"; edge: RealityEdge }
  | { type: "supersede_node"; nodeId: string; byNodeId: string }
  | { type: "supersede_edge"; edgeId: string; byEdgeId: string };

export interface RealityEvent {
  id: string;
  worldId: string;
  occurredAt: string;
  recordedAt: string;
  provenance: ProvenanceRef;
  mutation: RealityMutation;
}

export interface ShotTarget {
  id: string;
  sceneId: string;
  description: string;
  aspectRatio?: string;
  durationMs?: number;
  requiredNodeIds: string[];
}

export interface ForgeMediaHandoffV1 {
  contract: "ForgeMediaHandoff/v1";
  handoffId: string;
  worldId: string;
  continuityEventIds: string[];
  shotTargets: ShotTarget[];
  generatedAt: string;
}
