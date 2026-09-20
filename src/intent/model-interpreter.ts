import type { RealityGraph } from "../reality-graph.js";
import type {
  IntentFrame,
  IntentInterpretationRequest,
  IntentInterpreter,
} from "./frame.js";
import { assertValidIntentFrame } from "./frame.js";

export interface IntentModelContext {
  request: IntentInterpretationRequest;
  worldSnapshot: ReturnType<RealityGraph["snapshot"]>;
}

export interface IntentSemanticModel {
  interpret(context: IntentModelContext): Promise<unknown>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireString(
  record: Record<string, unknown>,
  key: string
): string {
  const value = record[key];
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Intent model output requires string field: ${key}`);
  }
  return value;
}

function requireArray(
  record: Record<string, unknown>,
  key: string
): unknown[] {
  const value = record[key];
  if (!Array.isArray(value)) {
    throw new Error(`Intent model output requires array field: ${key}`);
  }
  return value;
}

function parseSemanticAtom(value: unknown) {
  if (!isRecord(value)) {
    throw new Error("Semantic atom must be an object");
  }

  const argumentsValue = value.arguments ?? {};
  if (!isRecord(argumentsValue)) {
    throw new Error("Semantic atom arguments must be an object");
  }

  const atom: {
    id: string;
    predicate: string;
    subjectId?: string;
    objectId?: string;
    arguments: Record<string, string | number | boolean>;
  } = {
    id: requireString(value, "id"),
    predicate: requireString(value, "predicate"),
    arguments: {},
  };

  if (typeof value.subjectId === "string") atom.subjectId = value.subjectId;
  if (typeof value.objectId === "string") atom.objectId = value.objectId;

  for (const [key, item] of Object.entries(argumentsValue)) {
    if (
      typeof item !== "string" &&
      typeof item !== "number" &&
      typeof item !== "boolean"
    ) {
      throw new Error(
        `Semantic atom argument ${key} must be string, number, or boolean`
      );
    }
    atom.arguments[key] = item;
  }

  return atom;
}

function parseIntentFrame(
  raw: unknown,
  request: IntentInterpretationRequest,
  sourceId: string
): IntentFrame {
  if (!isRecord(raw)) {
    throw new Error("Intent model output must be an object");
  }

  const scope = requireString(raw, "scope");
  if (
    scope !== "action" &&
    scope !== "scene" &&
    scope !== "chapter" &&
    scope !== "arc" &&
    scope !== "author"
  ) {
    throw new Error("Intent model output contains unsupported scope");
  }

  const targets = requireArray(raw, "targets").map(value => {
    if (!isRecord(value)) {
      throw new Error("Intent target must be an object");
    }
    return {
      id: requireString(value, "id"),
      role: requireString(value, "role"),
    };
  });

  const goals = requireArray(raw, "goals").map(value => {
    const atom = parseSemanticAtom(value);
    if (!isRecord(value)) throw new Error("Goal must be an object");
    const rawPriority = requireString(value, "priority");
    if (rawPriority !== "required" && rawPriority !== "preferred") {
      throw new Error("Intent goal priority must be required or preferred");
    }
    const priority: "required" | "preferred" = rawPriority;
    return { ...atom, priority };
  });

  const constraints = requireArray(raw, "constraints").map(value => {
    const atom = parseSemanticAtom(value);
    if (!isRecord(value)) throw new Error("Constraint must be an object");
    const rawMode = requireString(value, "mode");
    if (rawMode !== "must" && rawMode !== "avoid" && rawMode !== "prefer") {
      throw new Error("Intent constraint mode must be must, avoid, or prefer");
    }
    const mode: "must" | "avoid" | "prefer" = rawMode;
    return { ...atom, mode };
  });

  const continuationRaw = raw.continuation;
  if (!isRecord(continuationRaw)) {
    throw new Error("Intent continuation must be an object");
  }
  const continuationMode = requireString(continuationRaw, "mode");
  if (
    continuationMode !== "hold" &&
    continuationMode !== "advance" &&
    continuationMode !== "conditional"
  ) {
    throw new Error("Intent continuation mode is invalid");
  }

  const continuation: IntentFrame["continuation"] = {
    mode: continuationMode,
  };
  if (typeof continuationRaw.condition === "string") {
    continuation.condition = continuationRaw.condition;
  }

  const confidence =
    typeof raw.confidence === "number" ? raw.confidence : undefined;

  return {
    id: requireString(raw, "id"),
    worldId: request.worldId,
    sceneId: request.sceneId,
    actorId: request.actorId,
    scope,
    sourceText: request.sourceText,
    targets,
    goals,
    methods: requireArray(raw, "methods").map(parseSemanticAtom),
    constraints,
    timing: requireArray(raw, "timing").map(parseSemanticAtom),
    directives: requireArray(raw, "directives").map(parseSemanticAtom),
    continuation,
    provenance: {
      sourceType: "model",
      sourceId,
      ...(confidence === undefined ? {} : { confidence }),
    },
  };
}

export class ModelIntentInterpreter implements IntentInterpreter {
  constructor(
    private readonly graph: RealityGraph,
    private readonly model: IntentSemanticModel,
    private readonly sourceId = "intent-model"
  ) {}

  async interpret(
    request: IntentInterpretationRequest
  ): Promise<IntentFrame> {
    const raw = await this.model.interpret({
      request,
      worldSnapshot: this.graph.snapshot(),
    });
    const frame = parseIntentFrame(raw, request, this.sourceId);
    assertValidIntentFrame(this.graph, frame);
    return frame;
  }
}
