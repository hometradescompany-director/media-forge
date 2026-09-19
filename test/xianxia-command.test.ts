import assert from "node:assert/strict";
import test from "node:test";

import {
  commitXianxiaCommand,
  createXianxiaAgencySession,
  interpretXianxiaCommand,
  proposeXianxiaCommand,
} from "../src/index.js";

test("natural-language punch maps to force without mutating canon before commit", () => {
  const session = createXianxiaAgencySession();
  const before = session.graph.node(session.ids.protagonistId);

  const interpretation = interpretXianxiaCommand(session, "Punch the boss.");
  assert.equal(interpretation.verb, "strike");
  assert.equal(interpretation.choice, "force");
  assert.equal(interpretation.advanceAfterCommit, false);

  const proposal = proposeXianxiaCommand(
    session,
    "scene:punching-bag",
    "Punch the boss.",
    "author:jarrod"
  );

  assert.equal(session.graph.node(session.ids.protagonistId)?.version, before?.version);
  assert.equal(proposal.agency.evaluation.conflicts.length, 0);
});

test("kill the boss and move on commits a fictional terminal state and advances", () => {
  const session = createXianxiaAgencySession();

  const proposal = proposeXianxiaCommand(
    session,
    "scene:boss",
    "Kill the boss, move on.",
    "author:jarrod"
  );

  const outcome = commitXianxiaCommand(
    session,
    proposal,
    "author:jarrod"
  );

  assert.equal(outcome.command.verb, "kill");
  assert.equal(outcome.next, "advance");
  assert.equal(outcome.targetState, "dead");
  assert.match(outcome.outcome, /is dead\. Advance\./);
  assert.match(outcome.chronicle.prose, /is dead\. Advance\./);
  assert.equal(
    session.graph.node(session.ids.rivalId)?.attributes.lifeState,
    "dead"
  );
});

test("unsupported prose is rejected instead of silently becoming canon", () => {
  const session = createXianxiaAgencySession();

  assert.throws(
    () => interpretXianxiaCommand(session, "Contemplate the moon."),
    /was not understood/
  );
});
