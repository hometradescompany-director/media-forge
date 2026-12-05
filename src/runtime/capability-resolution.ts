import type {
  RealityNode,
  RealityNodeKind,
} from "../contracts.js";
import type { IntentFrame, SemanticAtom } from "../intent/frame.js";
import type {
  IntentResolverRule,
  ResolutionEffect,
  ResolutionFinding,
  RuleResolution,
} from "./intent-resolution.js";

function stringArgument(
  atom: SemanticAtom | undefined,
  key: string
): string | undefined {
  const value = atom?.arguments[key];
  return typeof value === "string" ? value : undefined;
}

function stringAttr(
  node: RealityNode,
  key: string
): string | undefined {
  const value = node.attributes[key];
  return typeof value === "string" ? value : undefined;
}

function stringArrayAttr(node: RealityNode, key: string): string[] {
  const value = node.attributes[key];
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function recordAttr(
  node: RealityNode,
  key: string
): Record<string, unknown> {
  const value = node.attributes[key];
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  )
    ? { ...(value as Record<string, unknown>) }
    : {};
}

function capabilityMethod(intent: IntentFrame): SemanticAtom | undefined {
  return intent.methods.find(method => method.predicate === "use_capability");
}

function isRealityNodeKind(value: string): value is RealityNodeKind {
  return new Set<RealityNodeKind>([
    "world",
    "character",
    "location",
    "faction",
    "object",
    "rule",
    "event",
    "scene",
    "shot",
    "asset",
    "endeavour",
    "capability",
  ]).has(value as RealityNodeKind);
}

function worldEffect(
  graph: Parameters<IntentResolverRule["resolve"]>[0]["graph"],
  intent: IntentFrame,
  capability: RealityNode,
  achievedGoalPredicates: ReadonlySet<string>
): ResolutionEffect | undefined {
  const effectGoalPredicate = stringAttr(
    capability,
    "effectGoalPredicate"
  );
  const effectNodeId = stringAttr(capability, "effectNodeId");
  const effectNodeName = stringAttr(capability, "effectNodeName");
  const effectNodeKind = stringAttr(capability, "effectNodeKind");

  if (
    !effectGoalPredicate ||
    !effectNodeId ||
    !effectNodeName ||
    !effectNodeKind ||
    !achievedGoalPredicates.has(effectGoalPredicate) ||
    !isRealityNodeKind(effectNodeKind)
  ) {
    return undefined;
  }

  const existing = graph.node(effectNodeId);
  const attributes = {
    ...(existing?.attributes ?? {}),
    ...recordAttr(capability, "effectAttributes"),
    createdByCapabilityId: capability.id,
    sourceIntentId: intent.id,
    actorId: intent.actorId,
  };

  return {
    id: "capability-world-effect",
    ruleId: "reality.capability-resolution/v1",
    rationale:
      "An evidenced capability may create only the world effect explicitly declared by that capability.",
    mutation: {
      type: "upsert_node",
      node: {
        id: effectNodeId,
        kind: existing?.kind ?? effectNodeKind,
        name: effectNodeName,
        status: "candidate",
        attributes,
        version: existing ? existing.version + 1 : 1,
      },
    },
  };
}

export class CapabilityIntentResolver implements IntentResolverRule {
  readonly id = "reality.capability-resolution/v1";
  readonly priority = 200;

  applies({ intent }: Parameters<IntentResolverRule["applies"]>[0]): boolean {
    return intent.scope === "action" && capabilityMethod(intent) !== undefined;
  }

  resolve({
    graph,
    intent,
  }: Parameters<IntentResolverRule["resolve"]>[0]): RuleResolution {
    const actor = graph.node(intent.actorId);
    if (!actor) {
      return {
        effects: [],
        findings: [{
          code: "capability_actor_absent",
          severity: "blocker",
          message: "Capability use requires an actor present in canonical reality.",
          relatedNodeIds: [intent.actorId],
        }],
        achievedGoalIds: [],
        failedGoalIds: intent.goals.map(goal => goal.id),
        signals: [],
      };
    }

    const method = capabilityMethod(intent);
    const capabilityId =
      stringArgument(method, "capabilityId") ?? method?.objectId;

    if (!capabilityId) {
      return {
        effects: [],
        findings: [{
          code: "capability_reference_absent",
          severity: "blocker",
          message: "Capability use must name the canonical capability it relies on.",
          relatedNodeIds: [actor.id],
        }],
        achievedGoalIds: [],
        failedGoalIds: intent.goals.map(goal => goal.id),
        signals: [],
      };
    }

    const capability = graph.node(capabilityId);
    if (!capability || capability.kind !== "capability") {
      return {
        effects: [],
        findings: [{
          code: "required_capability_absent",
          severity: "blocker",
          message:
            `Intent requires capability ${capabilityId}, but current world state does not contain it.`,
          relatedNodeIds: [actor.id, capabilityId],
        }],
        achievedGoalIds: [],
        failedGoalIds: intent.goals.map(goal => goal.id),
        signals: [],
      };
    }

    const capabilityActorId = capability.attributes.actorId;
    if (
      typeof capabilityActorId === "string" &&
      capabilityActorId !== actor.id
    ) {
      return {
        effects: [],
        findings: [{
          code: "capability_not_available_to_actor",
          severity: "blocker",
          message:
            `Capability ${capability.name} exists, but is not currently available to ${actor.name}.`,
          relatedNodeIds: [actor.id, capability.id],
        }],
        achievedGoalIds: [],
        failedGoalIds: intent.goals.map(goal => goal.id),
        signals: [],
      };
    }

    const enabledGoalPredicates = new Set(
      stringArrayAttr(capability, "enabledGoalPredicates")
    );
    const achievedGoalIds: string[] = [];
    const failedGoalIds: string[] = [];
    const achievedGoalPredicates = new Set<string>();
    const findings: ResolutionFinding[] = [];

    for (const goal of intent.goals) {
      if (enabledGoalPredicates.has(goal.predicate)) {
        achievedGoalIds.push(goal.id);
        achievedGoalPredicates.add(goal.predicate);
        continue;
      }

      failedGoalIds.push(goal.id);
      findings.push({
        code: "capability_does_not_support_goal",
        severity: goal.priority === "required" ? "blocker" : "warning",
        message:
          `Capability ${capability.name} does not currently support goal ${goal.predicate}.`,
        relatedNodeIds: [actor.id, capability.id],
      });
    }

    if (intent.goals.length === 0) {
      findings.push({
        code: "capability_use_without_goal",
        severity: "blocker",
        message: "Capability use requires at least one explicit goal.",
        relatedNodeIds: [actor.id, capability.id],
      });
    }

    const blocked = findings.some(finding => finding.severity === "blocker");
    if (blocked) {
      return {
        effects: [],
        findings,
        achievedGoalIds,
        failedGoalIds,
        signals: [],
      };
    }

    const priorUseCount =
      typeof actor.attributes.capabilityUseCount === "number"
        ? actor.attributes.capabilityUseCount
        : 0;

    const effects: ResolutionEffect[] = [{
      id: "capability-use",
      ruleId: this.id,
      rationale:
        "The action becomes resolvable because an evidenced canonical capability now supports its goal.",
      mutation: {
        type: "upsert_node",
        node: {
          ...actor,
          status: "candidate",
          attributes: {
            ...actor.attributes,
            lastIntentId: intent.id,
            lastCapabilityId: capability.id,
            capabilityUseCount: priorUseCount + 1,
            lastCapabilityGoals: intent.goals.map(goal => goal.predicate),
          },
          version: actor.version + 1,
        },
      },
    }];

    const materializedWorldEffect = worldEffect(
      graph,
      intent,
      capability,
      achievedGoalPredicates
    );
    if (materializedWorldEffect) {
      effects.push(materializedWorldEffect);
    }

    return {
      effects,
      findings,
      achievedGoalIds,
      failedGoalIds,
      signals: [{
        id: `signal:${intent.id}:capability-now-available`,
        kind: "consequence",
        text:
          `${actor.name} can now perform this action because ${capability.name} exists in canonical world state.`,
        relatedNodeIds: [actor.id, capability.id],
      }, ...(materializedWorldEffect ? [{
        id: `signal:${intent.id}:capability-world-effect`,
        kind: "consequence" as const,
        text:
          `${capability.name} produced a persistent world effect through causal resolution.`,
        relatedNodeIds: [
          actor.id,
          capability.id,
          materializedWorldEffect.mutation.type === "upsert_node"
            ? materializedWorldEffect.mutation.node.id
            : capability.id,
        ],
      }] : [])],
    };
  }
}
