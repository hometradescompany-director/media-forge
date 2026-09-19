import test from "node:test";
import assert from "node:assert/strict";
import {
  RelationshipEndpointPolicy,
  WorldWeaver,
} from "./index.js";

test("accepted proposal becomes canon only after explicit commit", () => {
  const weaver = new WorldWeaver(undefined, [
    new RelationshipEndpointPolicy(),
  ]);

  weaver.createWorld("matrix");
  weaver.introduceEntity({
    id: "neo",
    worldId: "matrix",
    kind: "character",
    name: "Neo",
    attributes: { status: "uncertain" },
  });

  const base = weaver.getWorld("matrix");
  weaver.propose({
    id: "proposal-neo-status",
    worldId: "matrix",
    baseRevision: base.revision,
    proposedBy: "test",
    proposedAt: "2026-09-19T00:00:00Z",
    operations: [
      {
        type: "entity.attribute.set",
        entityId: "neo",
        key: "status",
        value: "awake",
      },
    ],
  });

  const evaluation = weaver.evaluate("proposal-neo-status");
  assert.equal(evaluation.accepted, true);
  assert.equal(
    weaver.getWorld("matrix").entities.neo.attributes.status,
    "uncertain"
  );

  weaver.commit("proposal-neo-status", evaluation.id);
  assert.equal(
    weaver.getWorld("matrix").entities.neo.attributes.status,
    "awake"
  );
});

test("stale proposals are rejected rather than silently rebased", () => {
  const weaver = new WorldWeaver();
  weaver.createWorld("world");
  weaver.introduceEntity({
    id: "a",
    worldId: "world",
    kind: "character",
    name: "A",
    attributes: {},
  });

  weaver.propose({
    id: "stale",
    worldId: "world",
    baseRevision: 0,
    proposedBy: "test",
    proposedAt: "2026-09-19T00:00:00Z",
    operations: [],
  });

  const evaluation = weaver.evaluate("stale");
  assert.equal(evaluation.accepted, false);
  assert.equal(
    evaluation.findings.some((finding) => finding.code === "STALE_BASE_REVISION"),
    true
  );
});

test("rejected relationship transition cannot enter canon", () => {
  const weaver = new WorldWeaver(undefined, [
    new RelationshipEndpointPolicy(),
  ]);
  weaver.createWorld("world");

  const base = weaver.getWorld("world");
  weaver.propose({
    id: "bad-relationship",
    worldId: "world",
    baseRevision: base.revision,
    proposedBy: "test",
    proposedAt: "2026-09-19T00:00:00Z",
    operations: [
      {
        type: "relationship.add",
        relationship: {
          id: "r1",
          worldId: "world",
          fromEntityId: "missing-a",
          toEntityId: "missing-b",
          type: "knows",
          attributes: {},
        },
      },
    ],
  });

  const evaluation = weaver.evaluate("bad-relationship");
  assert.equal(evaluation.accepted, false);
  assert.throws(() =>
    weaver.commit("bad-relationship", evaluation.id)
  );
});
