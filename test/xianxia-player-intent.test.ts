import assert from "node:assert/strict";
import test from "node:test";

import { createXianxiaAgencySession } from "../src/genres/xianxia/agency.js";
import {
  inferLegacyXianxiaChoice,
  interpretPlayerPhysicalIntent,
} from "../src/genres/xianxia/player-intent.js";
import { proposeXianxiaTurn } from "../src/genres/xianxia/turn.js";

test("freeform physical intent reaches the semantic Xianxia resolver", () => {
  const session = createXianxiaAgencySession();
  const frame = interpretPlayerPhysicalIntent(
    session,
    "scene:test:1",
    "Feint while he is distracted, then strike without being seen"
  );

  assert.ok(frame);
  assert.equal(frame.sourceText, "Feint while he is distracted, then strike without being seen");
  assert.ok(frame.goals.some(goal => goal.predicate === "defeat"));
  assert.ok(frame.methods.some(method => method.predicate === "deception"));
  assert.ok(frame.timing.some(item => item.predicate === "attention_shift"));
  assert.ok(frame.constraints.some(item => item.predicate === "avoid_detection"));

  const proposal = proposeXianxiaTurn(session, frame);
  assert.notEqual(proposal.resolution.status, "blocked");
  assert.ok(
    proposal.resolution.signals.some(signal =>
      signal.text.includes("without confirmed witnesses")
    )
  );
});

test("cultivation attack preserves an explicit spare constraint", () => {
  const session = createXianxiaAgencySession();
  const frame = interpretPlayerPhysicalIntent(
    session,
    "scene:test:2",
    "Cripple his dantian but keep him alive"
  );

  assert.ok(frame);
  assert.ok(frame.goals.some(goal => goal.predicate === "cripple_cultivation"));
  assert.ok(frame.goals.some(goal => goal.predicate === "preserve_life"));
  assert.ok(
    frame.methods.some(method => method.arguments.bodyTarget === "dantian")
  );
});

test("ordinary prose can still fall back to the original agency archetypes", () => {
  assert.equal(inferLegacyXianxiaChoice("I bow and walk away"), "restraint");
  assert.equal(inferLegacyXianxiaChoice("I bluff and bait him"), "guile");
  assert.equal(inferLegacyXianxiaChoice("I draw my sword and charge"), "force");
  assert.equal(inferLegacyXianxiaChoice("I compose a poem about rain"), null);
});
