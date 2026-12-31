import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

import {
  commitXianxiaChoice,
  createXianxiaAgencySession,
  proposeXianxiaChoice,
  type XianxiaAgencySession,
  type XianxiaChoice,
} from "../genres/xianxia/agency.js";
import {
  inferLegacyXianxiaChoice,
  interpretPlayerPhysicalIntent,
} from "../genres/xianxia/player-intent.js";
import {
  restoreXianxiaAgencySession,
  serializeXianxiaAgencySession,
} from "../genres/xianxia/persistence.js";
import {
  commitXianxiaOpenIntent,
  commitXianxiaTurn,
  proposeXianxiaTurn,
} from "../genres/xianxia/turn.js";
import { frameOpenIntent } from "../runtime/open-intent.js";

import { LESSONS, evaluateLesson, commitEducationTrial } from "../genres/xianxia/education.js";

const SAVE_PATH = resolve(
  process.env.REALITY_GENERATOR_SAVE ?? ".reality-generator/xianxia-agency.json"
);

function stateLine(session: XianxiaAgencySession): string {
  const hero = session.graph.node(session.ids.protagonistId);
  if (!hero) return "Lin Jian is absent.";
  const a = hero.attributes;
  return [
    "qi=" + String(a.qi ?? "?"),
    "standing=" + String(a.standing ?? "?"),
    "secrecy=" + String(a.secrecy ?? "?"),
    "realm=" + String(a.realm ?? "?"),
    "exposure=" + String(a.exposure ?? "unknown"),
  ].join(" · ");
}

async function saveSession(session: XianxiaAgencySession): Promise<void> {
  await mkdir(dirname(SAVE_PATH), { recursive: true });
  const temporary = SAVE_PATH + ".tmp";
  await writeFile(temporary, serializeXianxiaAgencySession(session), "utf8");
  await rename(temporary, SAVE_PATH);
}

async function loadSession(): Promise<{
  session: XianxiaAgencySession;
  resumed: boolean;
}> {
  try {
    const serialized = await readFile(SAVE_PATH, "utf8");
    return {
      session: restoreXianxiaAgencySession(serialized),
      resumed: true,
    };
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      return {
        session: createXianxiaAgencySession(),
        resumed: false,
      };
    }

    throw error;
  }
}

function printHelp(): void {
  output.write(
    [
      "",
      "Commands:",
      "  Write what Lin Jian attempts in ordinary language.",
      "  force / guile / restraint still work as direct fallback choices.",
      "  learn    open the Education trials",
      "  status   show current canonical state",
      "  history  show recent event receipts",
      "  save     write the event log now",
      "  new      begin a fresh world after confirmation",
      "  help     show this list",
      "  quit     save and leave",
      "",
      "Examples:",
      "  draw my sword and defeat Wei Rong",
      "  feint while he is distracted, then strike without being seen",
      "  cripple his dantian but keep him alive",
      "  bow and walk away",
      "",
    ].join("\n")
  );
}

function printHistory(session: XianxiaAgencySession): void {
  const events = session.graph.events().slice(-8);
  if (events.length === 0) {
    output.write("No events recorded.\n");
    return;
  }

  output.write("\nRecent receipts:\n");
  for (const event of events) {
    output.write(
      "  " +
        event.id +
        " · " +
        event.provenance.sourceType +
        ":" +
        event.provenance.sourceId +
        "\n"
    );
  }
  output.write("\n");
}

async function confirm(
  rl: ReturnType<typeof createInterface>,
  question: string
): Promise<boolean> {
  const value = (await rl.question(question)).trim().toLowerCase();
  return value === "y" || value === "yes";
}

async function commitSemanticTurn(
  rl: ReturnType<typeof createInterface>,
  session: XianxiaAgencySession,
  sourceText: string
): Promise<boolean> {
  const sceneId = "scene:agency:" + (session.graph.events().length + 1);
  const intent = interpretPlayerPhysicalIntent(
    session,
    sceneId,
    sourceText,
    "player:cli"
  );

  if (!intent) return false;

  const proposal = proposeXianxiaTurn(session, intent);
  output.write("\nResolution: " + proposal.resolution.status + "\n");

  for (const finding of proposal.resolution.findings) {
    output.write(
      "  [" + finding.severity + "] " + finding.message + "\n"
    );
  }
  for (const signal of proposal.resolution.signals) {
    output.write("  " + signal.text + "\n");
  }

  if (proposal.resolution.status === "blocked") return false;

  const accepted = await confirm(
    rl,
    "Commit this resolved outcome to canon? [y/N]: "
  );
  if (!accepted) {
    output.write("Outcome discarded. Canon unchanged.\n\n");
    return true;
  }

  const committed = commitXianxiaTurn(
    session,
    proposal,
    "player:cli",
    new Date().toISOString()
  );

  output.write("\nCanon changed.\n");
  for (const fact of committed.packet.immutableFacts) {
    output.write("  " + fact + "\n");
  }
  for (const signal of committed.packet.narrativeSignals) {
    output.write("  -> " + signal.text + "\n");
  }
  output.write(
    "Receipts: " +
      [
        committed.receipt.intentEventId,
        ...committed.receipt.effectEventIds,
      ].join(" · ") +
      "\n\n"
  );

  await saveSession(session);
  return true;
}

async function commitFallbackChoice(
  rl: ReturnType<typeof createInterface>,
  session: XianxiaAgencySession,
  sourceText: string
): Promise<boolean> {
  const direct = sourceText.trim().toLowerCase();
  const choice: XianxiaChoice | null =
    direct === "force" || direct === "guile" || direct === "restraint"
      ? direct
      : inferLegacyXianxiaChoice(sourceText);

  if (!choice) return false;

  const sceneId = "scene:agency:" + (session.graph.events().length + 1);
  const proposal = proposeXianxiaChoice(
    session,
    sceneId,
    choice,
    "player:cli",
    new Date().toISOString()
  );

  const accepted = await confirm(
    rl,
    "Interpret this as " + choice + ". Commit it to canon? [y/N]: "
  );
  if (!accepted) {
    output.write("Proposal discarded. Canon unchanged.\n\n");
    return true;
  }

  const beat = commitXianxiaChoice(
    session,
    proposal,
    "player:cli",
    new Date().toISOString()
  );

  output.write("\n" + beat.title + "\n");
  output.write(beat.prose + "\n");
  output.write("Continuity: " + beat.continuityAnchors.join(" · ") + "\n\n");
  await saveSession(session);
  return true;
}

async function main(): Promise<void> {
  const rl = createInterface({ input, output });
  const loaded = await loadSession();
  let session = loaded.session;

  output.write("\nReality Generator · Xianxia Agency Edition\n");
  output.write("Jade Bell Courtyard. Lin Jian faces Wei Rong.\n");
  output.write(
    loaded.resumed
      ? "Existing event history restored. The world remembers.\n"
      : "Fresh world seeded. Nothing becomes canon without your confirmation.\n"
  );
  output.write("Save: " + SAVE_PATH + "\n");
  output.write("Type help for commands.\n\n");

  try {
    while (true) {
      output.write("State: " + stateLine(session) + "\n");
      const raw = await rl.question("What do you do? > ");
      const command = raw.trim().toLowerCase();

      if (!command) {
        output.write("No action taken.\n\n");
        continue;
      }
      if (command === "quit" || command === "exit") {
        await saveSession(session);
        break;
      }
      if (command === "help") {
        printHelp();
        continue;
      }
      if (command === "learn") {
        for (const lesson of LESSONS) output.write(lesson.id + " · " + lesson.lore + "\n");
        const id = (await rl.question("Choose a lesson ID (or enter to return): ")).trim();
        const lesson = LESSONS.find(l => l.id === id);
        if (!lesson) continue;
        output.write(lesson.question + "\n");
        const rawInput = (await rl.question(lesson.variable + " [" + lesson.min + "–" + lesson.max + "]: ")).trim();
        const rawPrediction = (await rl.question("Predict the result: ")).trim();
        if (!rawInput || !rawPrediction) { output.write("Trial cancelled.\n"); continue; }
        const trialInput = Number(rawInput), prediction = Number(rawPrediction);
        try {
          const result = evaluateLesson(id, trialInput, prediction);
          output.write("Observed: " + result.outcome + (result.passed ? " · prediction matched" : " · revise your prediction") + "\n");
          output.write(lesson.explanation + "\n" + lesson.boundary + "\n");
          if (await confirm(rl, "Record this experiment in the chronicle? [y/N]: ")) {
            const receipt = commitEducationTrial(session, id, trialInput, prediction, true, new Date().toISOString());
            output.write("Witness: " + receipt.eventId + "\n");
            await saveSession(session);
          }
        } catch (error) {
          output.write("Trial not recorded: " + (error instanceof Error ? error.message : String(error)) + "\n");
        }
        continue;
      }
      if (command === "status") {
        output.write("State: " + stateLine(session) + "\n");
        output.write("Events: " + session.graph.events().length + "\n\n");
        continue;
      }
      if (command === "history") {
        printHistory(session);
        continue;
      }
      if (command === "save") {
        await saveSession(session);
        output.write("Saved.\n\n");
        continue;
      }
      if (command === "new") {
        if (await confirm(rl, "Start a fresh world and replace the current save? [y/N]: ")) {
          session = createXianxiaAgencySession();
          await saveSession(session);
          output.write("Fresh world seeded.\n\n");
        } else {
          output.write("Current world preserved.\n\n");
        }
        continue;
      }

      if (await commitSemanticTurn(rl, session, raw)) continue;
      if (["force", "guile", "restraint"].includes(command) && await commitFallbackChoice(rl, session, raw)) continue;

      const sceneId = "scene:agency:" + (session.graph.events().length + 1);
      const intent = frameOpenIntent({
        id: "player-open-" + (session.graph.events().length + 1),
        worldId: session.worldId,
        sceneId,
        actorId: session.ids.protagonistId,
        sourceText: raw.trim(),
        sourceId: "player:cli",
      });
      const proposal = proposeXianxiaTurn(session, intent);
      if (proposal.resolution.status !== "blocked") {
        output.write("The intent has a resolver; no change was committed.\n\n");
        continue;
      }
      if (!(await confirm(rl, "Begin pursuing this unresolved ambition? [y/N]: "))) {
        output.write("Intent discarded. Canon unchanged.\n\n");
        continue;
      }
      const preserved = commitXianxiaOpenIntent(session, proposal, "player:cli");
      output.write("Open endeavour: " + preserved.receipt.endeavourNodeId + "\n");
      output.write("The goal remains unresolved; future evidence may advance it.\n\n");
      await saveSession(session);
    }
  } finally {
    rl.close();
  }

  output.write(
    "\nChronicle closed with " +
      session.graph.events().length +
      " total events. The save remains replayable.\n"
  );
}

main().catch(error => {
  const message = error instanceof Error ? error.message : String(error);
  output.write(
    "\nXianxia Agency Edition stopped without overwriting continuity: " +
      message +
      "\n"
  );
  process.exitCode = 1;
});
