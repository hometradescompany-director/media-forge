import test from "node:test";
import assert from "node:assert/strict";
import {
  type ConsequenceRule,
  WorldWeaver,
} from "./index.js";

const woundRule: ConsequenceRule = {
  id: "wound-removes-combat-capability",
  derive({ directCandidateState }) {
    const hero = directCandidateState.entities.hero;
    if (hero?.attributes.status !== "wounded") return [];
    return [
      {
        id: "hero-can-no-longer-fight",
        rationale: "A wounded hero cannot continue as combat-ready in this bounded demo rule.",
        operations: [
          {
            type: "entity.attribute.set",
            entityId: "hero",
            key: "canFight",
            value: false,
          },
        ],
        evidence: { observedStatus: hero.attributes.status },
      },
    ];
  },
};

const recursiveRule: ConsequenceRule = {
  id: "combat-loss-raises-alarm",
  derive({ directCandidateState }) {
    const hero = directCandidateState.entities.hero;
    if (hero?.attributes.canFight !== false) return [];
    return [
      {
        id: "alarm-raised",
        rationale: "Would be a second-hop consequence and must wait for a later evaluation.",
        operations: [
          {
            type: "entity.attribute.set",
            entityId: "faction",
            key: "alert",
            value: "high",
          },
        ],
      },
    ];
  },
};

function seededWeaver(...rules: ConsequenceRule[]) {
  const weaver = new WorldWeaver(undefined, [], rules);
  weaver.createWorld("world");
  weaver.introduceEntity({
    id: "hero",
    worldId: "world",
    kind: "character",
    name: "Hero",
    attributes: { status: "ready", canFight: true },
  });
  weaver.introduceEntity({
    id: "faction",
    worldId: "world",
    kind: "faction",
    name: "Order",
    attributes: { alert: "low" },
  });
  return weaver;
}

test("derived consequences are evidence-bearing and commit only with canon", () => {
  const weaver = seededWeaver(woundRule);
  const base = weaver.getWorld("world");

  weaver.propose({
    id: "wound-hero",
    worldId: "world",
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

  const evaluation = weaver.evaluate("wound-hero");
  assert.equal(evaluation.accepted, true);
  assert.equal(evaluation.derivedOperations.length, 1);
  assert.equal(evaluation.candidateState?.entities.hero.attributes.canFight, false);
  assert.equal(
    evaluation.evidence.some((entry) => entry.kind === "derived-consequence"),
    true
  );

  // Evaluation is still not canon.
  assert.equal(weaver.getWorld("world").entities.hero.attributes.status, "ready");

  weaver.commit("wound-hero", evaluation.id);
  assert.equal(weaver.getWorld("world").entities.hero.attributes.status, "wounded");
  assert.equal(weaver.getWorld("world").entities.hero.attributes.canFight, false);
});

test("consequence rules are one-hop and do not recursively cascade in one evaluation", () => {
  const weaver = seededWeaver(woundRule, recursiveRule);
  const base = weaver.getWorld("world");
  weaver.propose({
    id: "wound-hero",
    worldId: "world",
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

  const evaluation = weaver.evaluate("wound-hero");
  assert.equal(evaluation.accepted, true);
  assert.equal(evaluation.candidateState?.entities.hero.attributes.canFight, false);
  assert.equal(evaluation.candidateState?.entities.faction.attributes.alert, "low");
});

test("conflicting derived consequences fail rather than silently choosing a winner", () => {
  const first: ConsequenceRule = {
    id: "first",
    derive() {
      return [{
        id: "first-effect",
        rationale: "first",
        operations: [{
          type: "entity.attribute.set",
          entityId: "hero",
          key: "fate",
          value: "north",
        }],
      }];
    },
  };
  const second: ConsequenceRule = {
    id: "second",
    derive() {
      return [{
        id: "second-effect",
        rationale: "second",
        operations: [{
          type: "entity.attribute.set",
          entityId: "hero",
          key: "fate",
          value: "south",
        }],
      }];
    },
  };

  const weaver = seededWeaver(first, second);
  const base = weaver.getWorld("world");
  weaver.propose({
    id: "conflict",
    worldId: "world",
    baseRevision: base.revision,
    proposedBy: "test",
    proposedAt: "2026-09-20T00:00:00Z",
    operations: [],
  });

  const evaluation = weaver.evaluate("conflict");
  assert.equal(evaluation.accepted, false);
  assert.equal(
    evaluation.findings.some(
      (finding) => finding.code === "CONFLICTING_DERIVED_CONSEQUENCES"
    ),
    true
  );
});
