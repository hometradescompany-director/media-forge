import type { RealityNode } from "../../contracts.js";
import type {
  IntentConstraint,
  IntentFrame,
  IntentGoal,
  SemanticAtom,
} from "../../intent/frame.js";
import { CapabilityIntentResolver } from "../../runtime/capability-resolution.js";
import type {
  IntentResolverRule,
  NarrativeSignal,
  ResolutionEffect,
  ResolutionFinding,
  RuleResolution,
} from "../../runtime/intent-resolution.js";

function numberAttr(node: RealityNode, key: string, fallback = 0): number {
  const value = node.attributes[key];
  return typeof value === "number" ? value : fallback;
}

function stringAttr(node: RealityNode, key: string, fallback: string): string {
  const value = node.attributes[key];
  return typeof value === "string" ? value : fallback;
}

function atomsWithPredicate<T extends SemanticAtom>(
  atoms: readonly T[],
  predicate: string
): T[] {
  return atoms.filter(atom => atom.predicate === predicate);
}

function hasPredicate<T extends SemanticAtom>(
  atoms: readonly T[],
  predicate: string
): boolean {
  return atoms.some(atom => atom.predicate === predicate);
}

function stringArgument(
  atom: SemanticAtom | undefined,
  key: string
): string | undefined {
  const value = atom?.arguments[key];
  return typeof value === "string" ? value : undefined;
}

function numberArgument(
  atom: SemanticAtom | undefined,
  key: string
): number | undefined {
  const value = atom?.arguments[key];
  return typeof value === "number" ? value : undefined;
}

function realmRank(node: RealityNode): number {
  const realm = stringAttr(node, "realm", "mortal").toLowerCase();
  const ranks: Record<string, number> = {
    mortal: 0,
    "body tempering": 1,
    "qi condensation": 2,
    "foundation establishment": 3,
    "core formation": 4,
    "nascent soul": 5,
    "spirit severing": 6,
    ascendant: 7,
  };

  return ranks[realm] ?? 0;
}

function primaryOpponent(frame: IntentFrame): string | undefined {
  const explicit = frame.targets.find(
    target => target.role === "opponent" || target.role === "target"
  );
  return explicit?.id ?? (
    frame.targets.length === 1 ? frame.targets[0]?.id : undefined
  );
}

function methodPotency(methods: readonly SemanticAtom[]): number {
  let potency = 0;

  for (const method of methods) {
    const explicit = numberArgument(method, "potency");
    if (explicit !== undefined) {
      potency += explicit;
      continue;
    }

    switch (method.predicate) {
      case "martial_strike":
        potency += 2;
        break;
      case "weapon_strike":
        potency += 3;
        break;
      case "qi_technique":
        potency += 4;
        break;
      case "cultivation_seal":
        potency += 3;
        break;
      case "deception":
        potency += 1;
        break;
    }
  }

  return potency;
}

function timingAdvantage(timing: readonly SemanticAtom[]): number {
  let advantage = 0;

  if (hasPredicate(timing, "attention_shift")) advantage += 2;
  if (hasPredicate(timing, "target_distracted")) advantage += 2;
  if (hasPredicate(timing, "ambush_window")) advantage += 3;

  return advantage;
}

function hardConstraint(
  constraints: readonly IntentConstraint[],
  predicate: string
): IntentConstraint | undefined {
  return constraints.find(
    constraint =>
      constraint.predicate === predicate &&
      (constraint.mode === "must" || constraint.mode === "avoid")
  );
}

function goal(
  goals: readonly IntentGoal[],
  predicate: string
): IntentGoal | undefined {
  return goals.find(candidate => candidate.predicate === predicate);
}

function changedNodeEffect(
  id: string,
  ruleId: string,
  rationale: string,
  node: RealityNode,
  attributes: Record<string, unknown>
): ResolutionEffect {
  return {
    id,
    ruleId,
    rationale,
    mutation: {
      type: "upsert_node",
      node: {
        ...node,
        status: "candidate",
        attributes,
        version: node.version + 1,
      },
    },
  };
}

export class XianxiaActionResolver implements IntentResolverRule {
  readonly id = "xianxia.action-resolution/v1";
  readonly priority = 100;

  applies({ intent }: Parameters<IntentResolverRule["applies"]>[0]): boolean {
    if (intent.scope !== "action") return false;

    const combatGoals = new Set([
      "kill",
      "defeat",
      "incapacitate",
      "cripple_cultivation",
      "preserve_life",
      "exit_scene",
    ]);
    const combatMethods = new Set([
      "martial_strike",
      "weapon_strike",
      "qi_technique",
      "cultivation_seal",
      "cultivation_strike",
      "deception",
    ]);

    return (
      intent.goals.some(goal => combatGoals.has(goal.predicate)) ||
      intent.methods.some(method => combatMethods.has(method.predicate))
    );
  }

  resolve({
    graph,
    intent,
  }: Parameters<IntentResolverRule["resolve"]>[0]): RuleResolution {
    const findings: ResolutionFinding[] = [];
    const signals: NarrativeSignal[] = [];
    const effects: ResolutionEffect[] = [];
    const achievedGoalIds: string[] = [];
    const failedGoalIds: string[] = [];

    const actor = graph.node(intent.actorId);
    const opponentId = primaryOpponent(intent);
    const opponent = opponentId ? graph.node(opponentId) : undefined;

    if (!actor) {
      return {
        effects: [],
        findings: [{
          code: "xianxia_actor_absent",
          severity: "blocker",
          message: "Xianxia action actor is absent from canonical reality",
          relatedNodeIds: [intent.actorId],
        }],
        achievedGoalIds: [],
        failedGoalIds: intent.goals.map(candidate => candidate.id),
        signals: [],
      };
    }

    if (!opponentId || !opponent) {
      return {
        effects: [],
        findings: [{
          code: "xianxia_opponent_ambiguous",
          severity: "blocker",
          message: "Physical Xianxia action requires one explicit canonical opponent",
          relatedNodeIds: intent.targets.map(target => target.id),
        }],
        achievedGoalIds: [],
        failedGoalIds: intent.goals.map(candidate => candidate.id),
        signals: [],
      };
    }

    const lifeState = stringAttr(opponent, "lifeState", "alive");
    const actorQi = numberAttr(actor, "qi");
    const opponentQi = numberAttr(opponent, "qi");
    const actorPower =
      actorQi +
      realmRank(actor) * 3 +
      methodPotency(intent.methods) +
      timingAdvantage(intent.timing);
    const opponentDefense =
      opponentQi +
      realmRank(opponent) * 3 +
      numberAttr(opponent, "awareness", 2);
    const margin = actorPower - opponentDefense;

    const killGoal = goal(intent.goals, "kill");
    const defeatGoal = goal(intent.goals, "defeat");
    const incapacitateGoal = goal(intent.goals, "incapacitate");
    const crippleGoal = goal(intent.goals, "cripple_cultivation");
    const preserveLifeGoal = goal(intent.goals, "preserve_life");
    const escapeGoal = goal(intent.goals, "exit_scene");

    if (killGoal && preserveLifeGoal) {
      findings.push({
        code: "contradictory_terminal_goals",
        severity: "blocker",
        message: "Intent simultaneously requires killing and preserving the same opponent",
        relatedNodeIds: [opponent.id],
      });

      return {
        effects: [],
        findings,
        achievedGoalIds: [],
        failedGoalIds: [killGoal.id, preserveLifeGoal.id],
        signals: [],
      };
    }

    if (lifeState === "dead") {
      findings.push({
        code: "opponent_already_dead",
        severity: "blocker",
        message: "Intent targets an opponent whose canonical life state is already dead",
        relatedNodeIds: [opponent.id],
      });

      return {
        effects: [],
        findings,
        achievedGoalIds: [],
        failedGoalIds: intent.goals.map(candidate => candidate.id),
        signals: [],
      };
    }

    const preciseMethod = intent.methods.find(method => {
      const bodyTarget = stringArgument(method, "bodyTarget");
      return bodyTarget === "dantian" || bodyTarget === "meridians";
    });
    const canLand = margin >= 0;
    const canKill = margin >= 3;
    const canCripple =
      margin >= 1 &&
      (
        preciseMethod !== undefined ||
        hasPredicate(intent.methods, "cultivation_seal") ||
        hasPredicate(intent.methods, "cultivation_strike")
      );

    const targetAttributes: Record<string, unknown> = {
      ...opponent.attributes,
      lastIntentAgainst: intent.id,
    };

    if (killGoal) {
      if (canKill) {
        targetAttributes.lifeState = "dead";
        targetAttributes.cultivationIntegrity = 0;
        achievedGoalIds.push(killGoal.id);
        signals.push({
          id: `signal:${intent.id}:death`,
          kind: "closure",
          text: `${opponent.name} is canonically dead as a resolved consequence, not because the author merely requested it.`,
          relatedNodeIds: [actor.id, opponent.id],
        });
      } else {
        targetAttributes.lifeState = "alive";
        targetAttributes.injuryPressure =
          numberAttr(opponent, "injuryPressure") + (canLand ? 2 : 0);
        targetAttributes.awareness =
          numberAttr(opponent, "awareness", 2) + 1;
        failedGoalIds.push(killGoal.id);
        signals.push({
          id: `signal:${intent.id}:failed-kill`,
          kind: "tension",
          text: `${actor.name} attempted a lethal outcome but the current world state did not support success.`,
          relatedNodeIds: [actor.id, opponent.id],
        });
      }
    }

    if (crippleGoal) {
      if (canCripple) {
        targetAttributes.cultivationIntegrity = 0;
        targetAttributes.cultivationState = "crippled";
        achievedGoalIds.push(crippleGoal.id);
        signals.push({
          id: `signal:${intent.id}:cultivation-crippled`,
          kind: "consequence",
          text: `${opponent.name}'s cultivation is crippled.`,
          relatedNodeIds: [opponent.id],
        });
      } else {
        failedGoalIds.push(crippleGoal.id);
        signals.push({
          id: `signal:${intent.id}:cultivation-resists`,
          kind: "tension",
          text: "The intended cultivation-breaking technique did not overcome the opponent's current defense.",
          relatedNodeIds: [actor.id, opponent.id],
        });
      }
    }

    if (defeatGoal || incapacitateGoal) {
      const succeeds = canLand;
      for (const candidate of [defeatGoal, incapacitateGoal]) {
        if (!candidate) continue;
        if (succeeds) achievedGoalIds.push(candidate.id);
        else failedGoalIds.push(candidate.id);
      }

      targetAttributes.combatState = succeeds ? "defeated" : "engaged";
      if (!succeeds) {
        targetAttributes.awareness =
          numberAttr(opponent, "awareness", 2) + 1;
      }
    }

    if (preserveLifeGoal) {
      if (targetAttributes.lifeState !== "dead") {
        targetAttributes.lifeState = "alive";
        achievedGoalIds.push(preserveLifeGoal.id);
      } else {
        failedGoalIds.push(preserveLifeGoal.id);
      }
    }

    if (escapeGoal) {
      if (canLand || margin >= -1) {
        achievedGoalIds.push(escapeGoal.id);
      } else {
        failedGoalIds.push(escapeGoal.id);
      }
    }

    const recognizedGoalPredicates = new Set([
      "kill",
      "defeat",
      "incapacitate",
      "cripple_cultivation",
      "preserve_life",
      "exit_scene",
    ]);

    for (const candidate of intent.goals) {
      if (recognizedGoalPredicates.has(candidate.predicate)) continue;

      findings.push({
        code: "goal_requires_another_resolver",
        severity: candidate.priority === "required" ? "warning" : "info",
        message: `Goal ${candidate.predicate} was preserved for another resolver instead of being guessed.`,
        relatedNodeIds: [actor.id, opponent.id],
      });
      failedGoalIds.push(candidate.id);
    }

    const avoidDetection = hardConstraint(
      intent.constraints,
      "avoid_detection"
    );
    const hideCultivation = hardConstraint(
      intent.constraints,
      "do_not_reveal_cultivation"
    );
    const usedVisibleQi =
      hasPredicate(intent.methods, "qi_technique") ||
      intent.methods.some(
        method => stringArgument(method, "visibility") === "obvious"
      );
    const location = graph.node(
      intent.targets.find(target => target.role === "location")?.id ??
      "location:jade-bell-courtyard"
    );
    const witnessPressure = location
      ? numberAttr(location, "witnessPressure", 2)
      : 2;
    const covertMethod =
      intent.methods.some(
        method =>
          method.predicate === "deception" ||
          stringArgument(method, "visibility") === "covert"
      ) ||
      hasPredicate(intent.timing, "attention_shift") ||
      hasPredicate(intent.timing, "ambush_window");
    const exposureScore =
      witnessPressure +
      (usedVisibleQi ? 3 : 0) -
      (covertMethod ? 3 : 0);
    const witnessed = exposureScore > 0;

    if (avoidDetection) {
      if (witnessed) {
        findings.push({
          code: "avoid_detection_failed",
          severity: avoidDetection.mode === "must" ? "warning" : "info",
          message: "The action resolved with witness exposure despite the concealment constraint",
          relatedNodeIds: location ? [actor.id, location.id] : [actor.id],
        });
      } else {
        signals.push({
          id: `signal:${intent.id}:unconfirmed-exposure`,
          kind: "continuity",
          text: "The action occurred without confirmed witnesses.",
          relatedNodeIds: [actor.id],
        });
      }
    }

    if (hideCultivation && usedVisibleQi) {
      findings.push({
        code: "cultivation_reveal_constraint_failed",
        severity: "warning",
        message: "The selected method exposes cultivation despite a concealment constraint",
        relatedNodeIds: [actor.id],
      });
    }

    const standingDelta =
      witnessed && (killGoal !== undefined || crippleGoal !== undefined)
        ? -1
        : 0;
    const actorAttributes: Record<string, unknown> = {
      ...actor.attributes,
      lastIntentId: intent.id,
      exposure: witnessed ? "witnessed" : "unconfirmed",
      standing: numberAttr(actor, "standing") + standingDelta,
    };

    effects.push(
      changedNodeEffect(
        "target-state",
        this.id,
        "Physical resolution changes only consequences supported by canonical capability, timing, and constraints.",
        opponent,
        targetAttributes
      ),
      changedNodeEffect(
        "actor-consequence",
        this.id,
        "The actor carries forward exposure and social consequence from the resolved action.",
        actor,
        actorAttributes
      )
    );

    signals.push({
      id: `signal:${intent.id}:power-margin`,
      kind: "continuity",
      text: `Resolved action margin: ${margin} (actor ${actorPower}, opposition ${opponentDefense}).`,
      relatedNodeIds: [actor.id, opponent.id],
    });

    if (witnessed) {
      signals.push({
        id: `signal:${intent.id}:witnesses`,
        kind: "hook",
        text: "Witness exposure creates downstream social and faction consequences without deciding them in advance.",
        relatedNodeIds: location ? [actor.id, location.id] : [actor.id],
      });
    }

    return {
      effects,
      findings,
      achievedGoalIds,
      failedGoalIds,
      signals,
    };
  }
}

export function xianxiaIntentRules(): readonly IntentResolverRule[] {
  return [new CapabilityIntentResolver(), new XianxiaActionResolver()];
}
