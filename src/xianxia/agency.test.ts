import test from "node:test";
import assert from "node:assert/strict";
import {
  applyXianxiaAgencyTurn,
  createXianxiaAgencySession,
  replayWorld,
} from "./index.js";

test("xianxia agency choice survives consequence evaluation, canon commit, replay, and chronicle projection", () => {
  const session = createXianxiaAgencySession("xianxia-test");

  const result = applyXianxiaAgencyTurn(session, {
    sceneId: "courtyard-challenge",
    choice: "force",
    proposedBy: "author",
    at: "2026-09-20T00:00:00Z",
  });

  assert.equal(result.evaluation.accepted, true);
  assert.equal(
    result.state.entities[session.ids.protagonistId].attributes["agency.choice"],
    "force"
  );
  assert.equal(
    result.state.entities[session.ids.protagonistId].attributes.qi,
    5
  );
  assert.equal(
    result.state.entities[session.ids.protagonistId].attributes.standing,
    2
  );
  assert.equal(
    result.state.entities[session.ids.protagonistId].attributes.secrecy,
    3
  );

  const replayed = replayWorld(session.worldId, session.weaver.history());
  assert.deepEqual(replayed, result.state);

  assert.equal(result.chronicle.choice, "force");
  assert.equal(result.chronicle.revision, result.state.revision);
  assert.match(result.chronicle.prose, /Lin Jian/);
  assert.match(result.chronicle.prose, /Wei Rong/);
  assert.equal(
    result.chronicle.continuityAnchors.includes("qi=5"),
    true
  );
});

test("different agency choices produce different bounded causal outcomes", () => {
  const guile = createXianxiaAgencySession("xianxia-guile");
  const guileResult = applyXianxiaAgencyTurn(guile, {
    sceneId: "courtyard-challenge",
    choice: "guile",
    proposedBy: "author",
    at: "2026-09-20T00:00:00Z",
  });

  const restraint = createXianxiaAgencySession("xianxia-restraint");
  const restraintResult = applyXianxiaAgencyTurn(restraint, {
    sceneId: "courtyard-challenge",
    choice: "restraint",
    proposedBy: "author",
    at: "2026-09-20T00:00:00Z",
  });

  assert.equal(
    guileResult.state.entities[guile.ids.protagonistId].attributes.secrecy,
    7
  );
  assert.equal(
    restraintResult.state.entities[restraint.ids.protagonistId].attributes.standing,
    -1
  );
  assert.notEqual(guileResult.chronicle.prose, restraintResult.chronicle.prose);
});
