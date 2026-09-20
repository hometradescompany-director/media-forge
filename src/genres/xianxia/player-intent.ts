import type { IntentConstraint, IntentFrame, IntentGoal, SemanticAtom } from "../../intent/frame.js";
import type { XianxiaAgencySession } from "./agency.js";

const hasAny = (text: string, terms: readonly string[]): boolean =>
  terms.some(term => text.includes(term));

function atom(
  id: string,
  predicate: string,
  argumentsValue: Record<string, string | number | boolean> = {}
): SemanticAtom {
  return { id, predicate, arguments: argumentsValue };
}

function goal(
  id: string,
  predicate: string,
  priority: IntentGoal["priority"] = "required"
): IntentGoal {
  return { ...atom(id, predicate), priority };
}

export function inferLegacyXianxiaChoice(
  sourceText: string
): "force" | "guile" | "restraint" | null {
  const text = sourceText.trim().toLowerCase();

  if (
    hasAny(text, [
      "attack", "fight", "strike", "punch", "kick", "hit", "charge",
      "smash", "break", "kill", "slay", "sword", "blade", "qi blast",
    ])
  ) return "force";

  if (
    hasAny(text, [
      "trick", "lie", "deceive", "bluff", "feint", "sneak", "distract",
      "pretend", "mislead", "scheme", "bait",
    ])
  ) return "guile";

  if (
    hasAny(text, [
      "wait", "leave", "walk away", "bow", "spare", "observe", "watch",
      "rest", "meditate", "refuse", "stand down", "hold back",
    ])
  ) return "restraint";

  return null;
}

export function interpretPlayerPhysicalIntent(
  session: XianxiaAgencySession,
  sceneId: string,
  sourceText: string,
  sourceId = "player:cli"
): IntentFrame | null {
  const text = sourceText.trim().toLowerCase();
  if (!text) return null;

  const wantsKill = hasAny(text, ["kill", "slay", "execute", "finish him"]);
  const wantsCripple = hasAny(text, [
    "cripple", "dantian", "meridian", "destroy cultivation", "seal cultivation",
  ]);
  const wantsEscape = hasAny(text, [
    "escape", "flee", "run away", "get out", "leave the fight",
  ]);
  const wantsDefeat = hasAny(text, [
    "attack", "fight", "defeat", "beat", "strike", "punch", "kick",
    "hit", "charge", "sword", "blade", "qi",
  ]);
  const wantsSpare = hasAny(text, [
    "spare", "do not kill", "don't kill", "keep him alive", "preserve his life",
  ]);

  if (!wantsKill && !wantsCripple && !wantsEscape && !wantsDefeat && !wantsSpare) {
    return null;
  }

  const goals: IntentGoal[] = [];
  if (wantsKill) goals.push(goal(sceneId + ":goal:kill", "kill"));
  if (wantsCripple) {
    goals.push(goal(sceneId + ":goal:cripple", "cripple_cultivation"));
  }
  if (wantsEscape) goals.push(goal(sceneId + ":goal:escape", "exit_scene"));
  if (wantsDefeat && !wantsKill) {
    goals.push(goal(sceneId + ":goal:defeat", "defeat"));
  }
  if (wantsSpare) goals.push(goal(sceneId + ":goal:spare", "preserve_life"));

  const methods: SemanticAtom[] = [];
  if (hasAny(text, ["sword", "blade", "weapon"])) {
    methods.push(atom(sceneId + ":method:weapon", "weapon_strike"));
  } else if (hasAny(text, ["qi", "technique", "energy"])) {
    methods.push(atom(sceneId + ":method:qi", "qi_technique"));
  } else {
    const bodyTarget = text.includes("dantian")
      ? "dantian"
      : text.includes("meridian")
        ? "meridians"
        : undefined;
    methods.push(
      atom(
        sceneId + ":method:martial",
        wantsCripple ? "cultivation_strike" : "martial_strike",
        bodyTarget ? { bodyTarget } : {}
      )
    );
  }

  if (hasAny(text, ["trick", "deceive", "feint", "bluff", "pretend"])) {
    methods.push(
      atom(sceneId + ":method:deception", "deception", { visibility: "covert" })
    );
  }

  const timing: SemanticAtom[] = [];
  if (hasAny(text, ["distracted", "looks away", "attention shifts"])) {
    timing.push(atom(sceneId + ":timing:shift", "attention_shift"));
  }
  if (hasAny(text, ["ambush", "from hiding", "from the shadows"])) {
    timing.push(atom(sceneId + ":timing:ambush", "ambush_window"));
  }

  const constraints: IntentConstraint[] = [];
  if (hasAny(text, ["unseen", "without being seen", "no one sees", "undetected"])) {
    constraints.push({
      ...atom(sceneId + ":constraint:undetected", "avoid_detection"),
      mode: "must",
    });
  }
  if (hasAny(text, ["hide my cultivation", "without revealing cultivation"])) {
    constraints.push({
      ...atom(
        sceneId + ":constraint:hide-cultivation",
        "do_not_reveal_cultivation"
      ),
      mode: "must",
    });
  }

  return {
    id: sceneId + ":intent",
    worldId: session.worldId,
    sceneId,
    actorId: session.ids.protagonistId,
    scope: "action",
    sourceText: sourceText.trim(),
    targets: [
      { id: session.ids.rivalId, role: "opponent" },
      { id: session.ids.locationId, role: "location" },
    ],
    goals,
    methods,
    constraints,
    timing,
    directives: [],
    continuation: { mode: "advance" },
    provenance: {
      sourceType: "human",
      sourceId,
      confidence: 1,
    },
  };
}
