import { RealityGraph } from "../reality-graph.js";

export type IntentScope =
  | "action"
  | "scene"
  | "chapter"
  | "arc"
  | "author";

export type SemanticValue = string | number | boolean;

export interface SemanticAtom {
  id: string;
  predicate: string;
  subjectId?: string;
  objectId?: string;
  arguments: Readonly<Record<string, SemanticValue>>;
}

export interface IntentTarget {
  id: string;
  role: string;
}

export interface IntentGoal extends SemanticAtom {
  priority: "required" | "preferred";
}

export interface IntentConstraint extends SemanticAtom {
  mode: "must" | "avoid" | "prefer";
}

export interface IntentContinuation {
  mode: "hold" | "advance" | "conditional";
  condition?: string;
}

export interface IntentProvenance {
  sourceType: "human" | "model" | "import";
  sourceId: string;
  confidence?: number;
}

export interface IntentFrame {
  id: string;
  worldId: string;
  sceneId: string;
  actorId: string;
  scope: IntentScope;
  sourceText: string;
  targets: readonly IntentTarget[];
  goals: readonly IntentGoal[];
  methods: readonly SemanticAtom[];
  constraints: readonly IntentConstraint[];
  timing: readonly SemanticAtom[];
  directives: readonly SemanticAtom[];
  continuation: IntentContinuation;
  provenance: IntentProvenance;
}

export interface IntentInterpretationRequest {
  worldId: string;
  sceneId: string;
  actorId: string;
  sourceText: string;
  visibleNodeIds: readonly string[];
  recentEventIds: readonly string[];
}

export interface IntentInterpreter {
  interpret(request: IntentInterpretationRequest): Promise<IntentFrame>;
}

export interface IntentFrameValidationIssue {
  code:
    | "empty_identity"
    | "world_mismatch"
    | "actor_absent"
    | "target_absent"
    | "duplicate_semantic_atom"
    | "invalid_confidence";
  message: string;
}

function semanticAtomIds(frame: IntentFrame): string[] {
  return [
    ...frame.goals.map(atom => atom.id),
    ...frame.methods.map(atom => atom.id),
    ...frame.constraints.map(atom => atom.id),
    ...frame.timing.map(atom => atom.id),
    ...frame.directives.map(atom => atom.id),
  ];
}

export function validateIntentFrame(
  graph: RealityGraph,
  frame: IntentFrame
): readonly IntentFrameValidationIssue[] {
  const issues: IntentFrameValidationIssue[] = [];

  if (
    !frame.id.trim() ||
    !frame.worldId.trim() ||
    !frame.sceneId.trim() ||
    !frame.actorId.trim() ||
    !frame.sourceText.trim()
  ) {
    issues.push({
      code: "empty_identity",
      message: "Intent identity, world, scene, actor, and source text must be explicit",
    });
  }

  const world = graph.node(frame.worldId);
  if (!world || world.kind !== "world") {
    issues.push({
      code: "world_mismatch",
      message: `Intent world is absent from Reality Graph: ${frame.worldId}`,
    });
  }

  if (!graph.node(frame.actorId)) {
    issues.push({
      code: "actor_absent",
      message: `Intent actor is absent from Reality Graph: ${frame.actorId}`,
    });
  }

  for (const target of frame.targets) {
    if (!graph.node(target.id)) {
      issues.push({
        code: "target_absent",
        message: `Intent target is absent from Reality Graph: ${target.id}`,
      });
    }
  }

  const ids = semanticAtomIds(frame);
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) {
      issues.push({
        code: "duplicate_semantic_atom",
        message: `Semantic atom ID is duplicated inside intent: ${id}`,
      });
    }
    seen.add(id);
  }

  const confidence = frame.provenance.confidence;
  if (
    confidence !== undefined &&
    (!Number.isFinite(confidence) || confidence < 0 || confidence > 1)
  ) {
    issues.push({
      code: "invalid_confidence",
      message: "Intent interpretation confidence must be between 0 and 1",
    });
  }

  return issues;
}

export function assertValidIntentFrame(
  graph: RealityGraph,
  frame: IntentFrame
): void {
  const issues = validateIntentFrame(graph, frame);
  if (issues.length > 0) {
    throw new Error(
      "Invalid intent frame: " + issues.map(issue => issue.message).join("; ")
    );
  }
}
