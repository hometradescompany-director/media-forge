import assert from "node:assert/strict";
import test from "node:test";

import {
  commitXianxiaChoice,
  createXianxiaAgencySession,
  proposeXianxiaChoice,
} from "../src/genres/xianxia/agency.js";

test("Xianxia choice remains non-canonical until explicitly committed", () => {
  const session = createXianxiaAgencySession();
  const before = session.graph.node(session.ids.protagonistId);

  const proposal = proposeXianxiaChoice(
    session,
    "scene:jaded-bell",
    "force",
    "author:fixture-operator"
  );

  assert.equal(session.graph.node(session.ids.protagonistId)?.version, before?.version);
  assert.equal(proposal.evaluation.conflicts.length, 0);

  const chronicle = commitXianxiaChoice(
    session,
    proposal,
    "author:fixture-operator"
  );

  const after = session.graph.node(session.ids.protagonistId);
  assert.equal(after?.attributes.lastAgencyChoice, "force");
  assert.equal(after?.version, (before?.version ?? 0) + 1);
  assert.match(chronicle.prose, /trading secrecy for visible strength/);
});

test("commit records a human authority boundary", () => {
  const session = createXianxiaAgencySession();
  const proposal = proposeXianxiaChoice(
    session,
    "scene:2",
    "guile",
    "author:fixture-operator"
  );

  assert.throws(
    () => commitXianxiaChoice(session, proposal, ""),
    /human committer/
  );
});
