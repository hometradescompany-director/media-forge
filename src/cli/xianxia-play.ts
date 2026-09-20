import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

import {
  commitXianxiaChoice,
  createXianxiaAgencySession,
  proposeXianxiaChoice,
  type XianxiaChoice,
} from "../genres/xianxia/agency.js";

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
  output.write("Choices are proposed first and only become canon after explicit confirmation.\n\n");

  try {
    while (true) {
      output.write("State: " + stateLine(session) + "\n");
      const raw = await rl.question("Choose force / guile / restraint, or quit: ");
      if (raw.trim().toLowerCase() === "quit") break;

      const choice = normaliseChoice(raw);
      if (!choice) {
        output.write("Unknown choice. Nothing changed.\n\n");
        continue;
      }

      const sceneId = "scene:agency:" + scene;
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
    }
  } finally {
    rl.close();
  }

  output.write("\nChronicle closed with " + session.graph.events().length + " total events.\n");
}

await main();
