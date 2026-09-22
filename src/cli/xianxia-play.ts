import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

import {
  commitXianxiaChoice,
  createXianxiaAgencySession,
  proposeXianxiaChoice,
  type XianxiaChoice,
} from "../genres/xianxia/agency.js";
import {
  commitXianxiaOpenIntent,
  proposeXianxiaTurn,
} from "../genres/xianxia/turn.js";
import { frameOpenIntent } from "../runtime/open-intent.js";

const choices: readonly XianxiaChoice[] = ["force", "guile", "restraint"];

function stateLine(session: ReturnType<typeof createXianxiaAgencySession>): string {
  const hero = session.graph.node(session.ids.protagonistId);
  if (!hero) return "Lin Jian is absent.";
  const a = hero.attributes;
  return [
    "qi=" + String(a.qi ?? "?"),
    "standing=" + String(a.standing ?? "?"),
    "secrecy=" + String(a.secrecy ?? "?"),
    "realm=" + String(a.realm ?? "?"),
  ].join(" · ");
}

function normaliseChoice(value: string): XianxiaChoice | null {
  const choice = value.trim().toLowerCase();
  return choices.includes(choice as XianxiaChoice) ? (choice as XianxiaChoice) : null;
}

async function main(): Promise<void> {
  const rl = createInterface({ input, output });
  const session = createXianxiaAgencySession();
  let scene = 1;

  output.write("\nReality Generator · Xianxia Agency Edition\n");
  output.write("Jade Bell Courtyard. Lin Jian faces Wei Rong.\n");
  output.write("No finite verb menu: describe what you do. Known immediate actions resolve now;\n");
  output.write("unresolved ambitions become canonical endeavours instead of being discarded or invented into success.\n\n");

  try {
    while (true) {
      output.write("State: " + stateLine(session) + "\n");
      const raw = await rl.question("What do you do? (or quit): ");
      const text = raw.trim();
      if (text.toLowerCase() === "quit") break;
      if (!text) {
        output.write("Silence changes nothing.\n\n");
        continue;
      }

      const choice = normaliseChoice(text);
      const sceneId = "scene:agency:" + scene;

      if (choice) {
        const proposal = proposeXianxiaChoice(session, sceneId, choice, "player:cli");
        const confirmed = (await rl.question(
          "Propose " + choice + ". Commit this choice to canon? [y/N]: ",
        )).trim().toLowerCase();

        if (confirmed !== "y" && confirmed !== "yes") {
          output.write("Proposal discarded. Canon unchanged.\n\n");
          continue;
        }

        const beat = commitXianxiaChoice(session, proposal, "player:cli");
        output.write("\n" + beat.title + "\n");
        output.write(beat.prose + "\n");
        output.write("Continuity: " + beat.continuityAnchors.join(" · ") + "\n");
        output.write("Events recorded: " + session.graph.events().length + "\n\n");
        scene += 1;
        continue;
      }

      const intent = frameOpenIntent({
        id: "player-open-" + scene,
        worldId: session.worldId,
        sceneId,
        actorId: session.ids.protagonistId,
        sourceText: text,
        sourceId: "player:cli",
      });
      const proposal = proposeXianxiaTurn(session, intent);

      if (proposal.resolution.status !== "blocked") {
        output.write("The world unexpectedly has a resolver for that intent; use the resolved-turn path.\n\n");
        continue;
      }

      const confirmed = (await rl.question(
        "The world cannot complete that ambition yet. Begin pursuing it anyway? [y/N]: ",
      )).trim().toLowerCase();

      if (confirmed !== "y" && confirmed !== "yes") {
        output.write("Intent discarded. Canon unchanged.\n\n");
        continue;
      }

      const preserved = commitXianxiaOpenIntent(
        session,
        proposal,
        "player:cli"
      );
      output.write("\nOpen endeavour entered canon.\n");
      output.write("Intent: " + text + "\n");
      output.write("Endeavour: " + preserved.receipt.endeavourNodeId + "\n");
      output.write("Reality has not pretended the goal succeeded; later evidence may advance or falsify it.\n");
      output.write("Events recorded: " + session.graph.events().length + "\n\n");
      scene += 1;
    }
  } finally {
    rl.close();
  }

  output.write("\nChronicle closed with " + session.graph.events().length + " total events.\n");
}

await main();
