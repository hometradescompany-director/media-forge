import assert from "node:assert/strict";
import test from "node:test";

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
