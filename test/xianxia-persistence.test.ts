import assert from "node:assert/strict";
import test from "node:test";
import { frameOpenIntent } from "../src/runtime/open-intent.js";
import { commitXianxiaOpenIntent, proposeXianxiaTurn } from "../src/genres/xianxia/turn.js";

import {
  commitXianxiaChoice,
  createXianxiaAgencySession,
  proposeXianxiaChoice,
} from "../src/genres/xianxia/agency.js";
import {
  restoreXianxiaAgencySession,
  serializeXianxiaAgencySession,
} from "../src/genres/xianxia/persistence.js";

test("Xianxia session saves and restores from the canonical event log", () => {
  const session = createXianxiaAgencySession();
  const proposal = proposeXianxiaChoice(
    session,
    "scene:persist:1",
    "guile",
    "player:test"
  );
  commitXianxiaChoice(session, proposal, "player:test");

  const serialized = serializeXianxiaAgencySession(session);
  const restored = restoreXianxiaAgencySession(serialized);

  assert.deepEqual(restored.graph.events(), session.graph.events());
  assert.deepEqual(
    restored.graph.node(restored.ids.protagonistId),
    session.graph.node(session.ids.protagonistId)
  );
});

test("restore refuses a save with no reality history", () => {
  assert.throws(
    () => restoreXianxiaAgencySession("[]"),
    /contains no reality events/
  );
});


test("unresolved ambitions survive save and replay without becoming completed facts", () => {
  const session = createXianxiaAgencySession();
  const intent = frameOpenIntent({
    id: "intent:library",
    worldId: session.worldId,
    sceneId: "scene:library",
    actorId: session.ids.protagonistId,
    sourceText: "Establish a library that preserves the stories of every village.",
    sourceId: "player:test",
  });
  const proposal = proposeXianxiaTurn(session, intent);
  assert.equal(proposal.resolution.status, "blocked");
  const preserved = commitXianxiaOpenIntent(session, proposal, "player:test");
  const restored = restoreXianxiaAgencySession(serializeXianxiaAgencySession(session));
  assert.deepEqual(restored.graph.events(), session.graph.events());
  assert.deepEqual(restored.graph.node(preserved.receipt.endeavourNodeId),
    session.graph.node(preserved.receipt.endeavourNodeId));
  assert.equal(restored.graph.node(preserved.receipt.endeavourNodeId)?.attributes.standing, "open");
});
