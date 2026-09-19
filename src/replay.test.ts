import test from "node:test";
import assert from "node:assert/strict";
import {
  type ConsequenceRule,
  parseHistory,
  replayWorld,
  serializeHistory,
  WorldWeaver,
} from "./index.js";

const consequence: ConsequenceRule = {
  id: "wound-has-consequence",
  derive({ directCandidateState }) {
    if (directCandidateState.entities.hero?.attributes.status !== "wounded") {
      return [];
    }
    return [
      {
        id: "combat-capability-falls",
        rationale: "Wounded hero loses combat capability.",
        operations: [
          {
            type: "entity.attribute.set",
            entityId: "hero",
            key: "canFight",
            value: false,
          },
        ],
      },
    ];
  },
};

test("canonical world can be reconstructed from serialized event history", () => {
  const weaver = new WorldWeaver(undefined, [], [consequence]);
  weaver.createWorld("xianxia");
  weaver.introduceEntity({
    id: "hero",
    worldId: "xianxia",
    kind: "character",
    name: "Lin",
    attributes: { status: "ready", canFight: true },
  });
  weaver.introduceEntity({
    id: "sect",
    worldId: "xianxia",
    kind: "faction",
    name: "Jade Gate",
    attributes: { standing: "neutral" },
  });
  weaver.addRelationship({
    id: "hero-sect",
    worldId: "xianxia",
    fromEntityId: "hero",
    toEntityId: "sect",
    type: "member_of",
    attributes: {},
  });

  const base = weaver.getWorld("xianxia");
  weaver.propose({
    id: "wound",
    worldId: "xianxia",
    baseRevision: base.revision,
    proposedBy: "test",
    proposedAt: "2026-09-20T00:00:00Z",
    operations: [
      {
        type: "entity.attribute.set",
        entityId: "hero",
        key: "status",
        value: "wounded",
      },
    ],
  });
  const evaluation = weaver.evaluate("wound");
  weaver.commit("wound", evaluation.id);

  const history = parseHistory(serializeHistory(weaver.history()));
  const replayed = replayWorld("xianxia", history);

  assert.deepEqual(replayed, weaver.getWorld("xianxia"));
  assert.equal(replayed.entities.hero.attributes.status, "wounded");
  assert.equal(replayed.entities.hero.attributes.canFight, false);
  assert.equal(replayed.relationships["hero-sect"].type, "member_of");
});

test("replay rejects revision gaps rather than inventing missing history", () => {
  assert.throws(() =>
    replayWorld("world", [
      { type: "world.created", worldId: "world", revision: 0, at: "t0" },
      {
        type: "entity.introduced",
        worldId: "world",
        entityId: "a",
        entity: {
          id: "a",
          worldId: "world",
          kind: "character",
          name: "A",
          attributes: {},
        },
        revision: 2,
        at: "t1",
      },
    ])
  );
});
