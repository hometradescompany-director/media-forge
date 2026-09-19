import {
  commitXianxiaChoice,
  proposeXianxiaChoice,
  type XianxiaAgencySession,
  type XianxiaChoice,
  type XianxiaChoiceProposal,
  type XianxiaChronicleBeat,
} from "./agency.js";

export type XianxiaCommandVerb =
  | "strike"
  | "kill"
  | "spare"
  | "deceive"
  | "withdraw";

export interface XianxiaCommandInterpretation {
  rawText: string;
  normalizedText: string;
  verb: XianxiaCommandVerb;
  choice: XianxiaChoice;
  targetId: string;
  advanceAfterCommit: boolean;
}

export interface XianxiaCommandProposal {
  command: XianxiaCommandInterpretation;
  agency: XianxiaChoiceProposal;
}

export interface XianxiaCommandOutcome {
  command: XianxiaCommandInterpretation;
  chronicle: XianxiaChronicleBeat;
  targetState: string;
  outcome: string;
  next: "advance" | "continue";
  continuationSeed: string;
}

function matchesAny(text: string, patterns: readonly RegExp[]): boolean {
  return patterns.some(pattern => pattern.test(text));
}

export function interpretXianxiaCommand(
  session: XianxiaAgencySession,
  rawText: string
): XianxiaCommandInterpretation {
  const normalizedText = rawText.trim().toLowerCase();

  if (!normalizedText) {
    throw new Error("Xianxia command cannot be empty");
  }

  let verb: XianxiaCommandVerb;
  let choice: XianxiaChoice;

  if (
    matchesAny(normalizedText, [
      /\bkill\b/,
      /\bslay\b/,
      /\bexecute\b/,
      /\bbehead\b/,
      /\bfinish (?:him|her|them|the boss|the rival)\b/,
      /\bend (?:him|her|them|the boss|the rival)\b/,
    ])
  ) {
    verb = "kill";
    choice = "force";
  } else if (
    matchesAny(normalizedText, [
      /\bspare\b/,
      /\bmercy\b/,
      /\blet (?:him|her|them|the boss|the rival) live\b/,
    ])
  ) {
    verb = "spare";
    choice = "restraint";
  } else if (
    matchesAny(normalizedText, [
      /\bdeceive\b/,
      /\btrick\b/,
      /\bbluff\b/,
      /\bfeint\b/,
      /\bmisdirect\b/,
    ])
  ) {
    verb = "deceive";
    choice = "guile";
  } else if (
    matchesAny(normalizedText, [
      /\bwithdraw\b/,
      /\bretreat\b/,
      /\bdisengage\b/,
      /\bleave the fight\b/,
    ])
  ) {
    verb = "withdraw";
    choice = "restraint";
  } else if (
    matchesAny(normalizedText, [
      /\bpunch\b/,
      /\bhit\b/,
      /\bstrike\b/,
      /\battack\b/,
      /\bfight\b/,
      /\bkick\b/,
      /\bsmash\b/,
    ])
  ) {
    verb = "strike";
    choice = "force";
  } else {
    throw new Error(
      "Xianxia command was not understood; use a bounded action such as strike, kill, spare, deceive, or withdraw"
    );
  }

  const explicitAdvance = matchesAny(normalizedText, [
    /\bmove on\b/,
    /\badvance\b/,
    /\bnext scene\b/,
    /\bcontinue onward\b/,
    /\bkeep going\b/,
  ]);

  return {
    rawText,
    normalizedText,
    verb,
    choice,
    targetId: session.ids.rivalId,
    advanceAfterCommit:
      explicitAdvance || verb === "kill" || verb === "spare" || verb === "withdraw",
  };
}

export function proposeXianxiaCommand(
  session: XianxiaAgencySession,
  sceneId: string,
  rawText: string,
  proposedBy: string,
  at = "2026-09-20T00:00:00Z"
): XianxiaCommandProposal {
  const command = interpretXianxiaCommand(session, rawText);
  const agency = proposeXianxiaChoice(
    session,
    sceneId,
    command.choice,
    proposedBy,
    at
  );

  return { command, agency };
}

function preflightTerminalTarget(
  session: XianxiaAgencySession,
  command: XianxiaCommandInterpretation
): void {
  if (command.verb !== "kill" && command.verb !== "spare") return;

  const target = session.graph.node(command.targetId);
  if (!target) {
    throw new Error("Xianxia command target is absent from Reality Graph");
  }

  const lifeState = String(target.attributes.lifeState ?? "alive");
  if (lifeState === "dead") {
    throw new Error(
      command.verb === "kill"
        ? "Xianxia command target is already dead"
        : "Xianxia command cannot spare a dead target"
    );
  }
}

function applyTerminalTargetState(
  session: XianxiaAgencySession,
  command: XianxiaCommandInterpretation,
  committedBy: string,
  sceneId: string,
  at: string
): void {
  if (command.verb !== "kill" && command.verb !== "spare") return;

  const target = session.graph.node(command.targetId);
  if (!target) {
    throw new Error("Xianxia command target is absent from Reality Graph");
  }

  const terminalAttributes =
    command.verb === "kill"
      ? {
          lifeState: "dead",
          lastOutcome: "killed",
          defeatedBy: session.ids.protagonistId,
          lastSceneId: sceneId,
        }
      : {
          lifeState: "alive",
          lastOutcome: "spared",
          sparedBy: session.ids.protagonistId,
          lastSceneId: sceneId,
        };

  session.graph.append({
    id: `event:xianxia-command:${sceneId}:${command.verb}:${session.graph.events().length}`,
    worldId: session.worldId,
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
        ...target,
        status: "canonical",
        attributes: {
          ...target.attributes,
          ...terminalAttributes,
        },
        version: target.version + 1,
      },
    },
  });
}

function commandOutcomeText(
  command: XianxiaCommandInterpretation,
  targetName: string
): string {
  switch (command.verb) {
    case "kill":
      return `${targetName} is dead. Advance.`;
    case "spare":
      return `${targetName} lives. Advance.`;
    case "strike":
      return `${targetName} takes the hit.`;
    case "deceive":
      return `${targetName} accepts the false read.`;
    case "withdraw":
      return `The confrontation is left behind. Advance.`;
  }
}

export function commitXianxiaCommand(
  session: XianxiaAgencySession,
  proposal: XianxiaCommandProposal,
  committedBy: string,
  at = "2026-09-20T00:00:00Z"
): XianxiaCommandOutcome {
  if (!committedBy.trim()) {
    throw new Error("Xianxia canon commit requires a human committer");
  }

  preflightTerminalTarget(session, proposal.command);

  const baseChronicle = commitXianxiaChoice(
    session,
    proposal.agency,
    committedBy,
    at
  );

  applyTerminalTargetState(
    session,
    proposal.command,
    committedBy,
    proposal.agency.sceneId,
    at
  );

  const target = session.graph.node(proposal.command.targetId);
  if (!target) {
    throw new Error("Xianxia command target disappeared after commit");
  }

  const targetState = String(target.attributes.lifeState ?? "active");
  const outcome = commandOutcomeText(proposal.command, target.name);
  const next = proposal.command.advanceAfterCommit ? "advance" : "continue";
  const chronicle: XianxiaChronicleBeat = {
    ...baseChronicle,
    prose: baseChronicle.prose + " " + outcome,
    continuityAnchors: [
      ...baseChronicle.continuityAnchors,
      "target=" + target.name,
      "targetState=" + targetState,
      "command=" + proposal.command.verb,
    ],
  };

  return {
    command: proposal.command,
    chronicle,
    targetState,
    outcome,
    next,
    continuationSeed:
      `${outcome} next=${next}; ${chronicle.continuityAnchors.join("; ")}`,
  };
}
