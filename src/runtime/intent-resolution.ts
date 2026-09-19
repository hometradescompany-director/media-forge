import type {
  RealityEvent,
  RealityMutation,
} from "../contracts.js";
import { RealityGraph } from "../reality-graph.js";
import type { IntentFrame } from "../intent/frame.js";
import { assertValidIntentFrame } from "../intent/frame.js";
import { mutationTargetKey } from "./mutation-target.js";

export interface ResolutionFinding {
  code: string;
  severity: "info" | "warning" | "blocker";
  message: string;
  relatedNodeIds: readonly string[];
}

export interface NarrativeSignal {
  id: string;
  kind:
    | "consequence"
    | "tension"
    | "reveal"
    | "hook"
    | "continuity"
    | "closure";
  text: string;
  relatedNodeIds: readonly string[];
}

export interface ResolutionEffect {
  id: string;
  ruleId: string;
  rationale: string;
  mutation: RealityMutation;
}

export interface RuleResolution {
  effects: readonly ResolutionEffect[];
  findings: readonly ResolutionFinding[];
  achievedGoalIds: readonly string[];
  failedGoalIds: readonly string[];
  signals: readonly NarrativeSignal[];
}

export interface IntentResolutionContext {
  graph: RealityGraph;
  intent: IntentFrame;
}

export interface IntentResolverRule {
  readonly id: string;
  readonly priority: number;
  applies(context: IntentResolutionContext): boolean;
  resolve(context: IntentResolutionContext): RuleResolution;
}

export interface WorldResolution {
  intentId: string;
  status: "resolved" | "partial" | "blocked";
  appliedRuleIds: readonly string[];
  effects: readonly ResolutionEffect[];
  findings: readonly ResolutionFinding[];
  achievedGoalIds: readonly string[];
  failedGoalIds: readonly string[];
  signals: readonly NarrativeSignal[];
}

function unique(values: readonly string[]): string[] {
  return [...new Set(values)];
}

function detectEffectConflicts(
  effects: readonly ResolutionEffect[]
): ResolutionFinding[] {
  const byTarget = new Map<string, ResolutionEffect>();
  const findings: ResolutionFinding[] = [];

  for (const effect of effects) {
    const target = mutationTargetKey(effect.mutation);
    const prior = byTarget.get(target);

    if (prior) {
      findings.push({
        code: "effect_target_conflict",
        severity: "blocker",
        message:
          `Resolver effects ${prior.id} and ${effect.id} both mutate ${target}; compose them explicitly inside one rule instead of relying on order.`,
        relatedNodeIds: [],
      });
      continue;
    }

    byTarget.set(target, effect);
  }

  return findings;
}

export function resolveIntent(
  graph: RealityGraph,
  intent: IntentFrame,
  rules: readonly IntentResolverRule[]
): WorldResolution {
  assertValidIntentFrame(graph, intent);

  const ordered = [...rules].sort(
    (a, b) => b.priority - a.priority || a.id.localeCompare(b.id)
  );
  const applied = ordered.filter(rule => rule.applies({ graph, intent }));

  if (applied.length === 0) {
    return {
      intentId: intent.id,
      status: "blocked",
      appliedRuleIds: [],
      effects: [],
      findings: [{
        code: "no_resolver_rule",
        severity: "blocker",
        message: "No world rule claims this intent yet; intent was preserved but not invented into reality.",
        relatedNodeIds: [intent.actorId, ...intent.targets.map(target => target.id)],
      }],
      achievedGoalIds: [],
      failedGoalIds: intent.goals.map(goal => goal.id),
      signals: [],
    };
  }

  const parts = applied.map(rule => rule.resolve({ graph, intent }));
  const effects = parts.flatMap(part => part.effects);
  const findings = [
    ...parts.flatMap(part => part.findings),
    ...detectEffectConflicts(effects),
  ];
  const achievedGoalIds = unique(
    parts.flatMap(part => part.achievedGoalIds)
  );
  const failedGoalIds = unique(
    parts.flatMap(part => part.failedGoalIds)
  ).filter(id => !achievedGoalIds.includes(id));
  const signals = parts.flatMap(part => part.signals);

  const blocked = findings.some(finding => finding.severity === "blocker");
  const requiredFailed = intent.goals.some(
    goal => goal.priority === "required" && failedGoalIds.includes(goal.id)
  );

  return {
    intentId: intent.id,
    status: blocked
      ? "blocked"
      : requiredFailed || failedGoalIds.length > 0
        ? "partial"
        : "resolved",
    appliedRuleIds: applied.map(rule => rule.id),
    effects,
    findings,
    achievedGoalIds,
    failedGoalIds,
    signals,
  };
}

function canonicalizeMutation(mutation: RealityMutation): RealityMutation {
  switch (mutation.type) {
    case "upsert_node":
      return {
        type: "upsert_node",
        node: { ...mutation.node, status: "canonical" },
      };
    case "upsert_edge":
      return {
        type: "upsert_edge",
        edge: { ...mutation.edge, status: "canonical" },
      };
    case "supersede_node":
      return mutation;
    case "supersede_edge":
      return mutation;
  }
}

export interface IntentCommitReceipt {
  intentEventId: string;
  effectEventIds: readonly string[];
}

export function commitIntentResolution(
  graph: RealityGraph,
  intent: IntentFrame,
  resolution: WorldResolution,
  committedBy: string,
  at = "2026-09-20T00:00:00Z"
): IntentCommitReceipt {
  if (!committedBy.trim()) {
    throw new Error("Intent resolution commit requires a human committer");
  }
  if (resolution.intentId !== intent.id) {
    throw new Error("Intent resolution does not belong to this intent");
  }
  if (resolution.status === "blocked") {
    throw new Error("Blocked intent resolution cannot become canon");
  }

  const intentEventId =
    `event:intent:${intent.id}:${graph.events().length}`;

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
        name: `Intent: ${intent.sourceText}`,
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
          resolutionStatus: resolution.status,
          appliedRuleIds: [...resolution.appliedRuleIds],
        },
        version: 1,
      },
    },
  };

  graph.append(intentEvent);

  const effectEventIds: string[] = [];
  for (const effect of resolution.effects) {
    const eventId =
      `event:intent-effect:${intent.id}:${effect.id}:${graph.events().length}`;

    graph.append({
      id: eventId,
      worldId: intent.worldId,
      occurredAt: at,
      recordedAt: at,
      provenance: {
        sourceType: "system",
        sourceId: effect.ruleId,
        actorId: committedBy,
      },
      mutation: canonicalizeMutation(effect.mutation),
    });

    effectEventIds.push(eventId);
  }

  return { intentEventId, effectEventIds };
}
