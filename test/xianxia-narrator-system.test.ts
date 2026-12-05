import assert from "node:assert/strict";
import test from "node:test";

import {
  DeterministicXianxiaNarrator,
  HEAVENLY_DAO_SYSTEM,
  commitXianxiaTurn,
  createXianxiaAgencySession,
  projectXianxiaExperience,
  proposeXianxiaTurn,
} from "../src/index.js";

function intent(session: ReturnType<typeof createXianxiaAgencySession>) {
  return {
    id: "intent:narrator-system",
    worldId: session.worldId,
    sceneId: "scene:jade-bell",
    actorId: session.ids.protagonistId,
    scope: "action" as const,
    sourceText: "Keep talking while I edge toward the pillar and watch his footing.",
    targets: [
      { id: session.ids.rivalId, role: "opponent" },
      { id: session.ids.locationId, role: "location" },
    ],
    goals: [{
      id: "goal:exit",
      predicate: "exit_scene",
      priority: "preferred" as const,
      arguments: {},
    }],
    methods: [{
      id: "method:deception",
      predicate: "deception",
      subjectId: session.ids.protagonistId,
      arguments: { visibility: "covert", potency: 1 },
    }],
    constraints: [{
      id: "constraint:hidden",
      predicate: "avoid_detection",
      mode: "prefer" as const,
      arguments: {},
    }],
    timing: [{
      id: "timing:attention",
      predicate: "attention_shift",
      arguments: {},
    }],
    directives: [],
    continuation: { mode: "advance" as const },
    provenance: { sourceType: "human" as const, sourceId: "player:test" },
  };
}

test("narrator and System project committed reality without becoming authority", async () => {
  const session = createXianxiaAgencySession();
  const proposal = proposeXianxiaTurn(session, intent(session));
  const turn = commitXianxiaTurn(session, proposal, "player:test");

  const before = session.graph.events().length;
  const experience = await projectXianxiaExperience(
    session,
    turn,
    new DeterministicXianxiaNarrator(),
    {
      id: "lens:test",
      voice: "cultivation-epic",
      person: "second",
      tense: "present",
      omniscience: "bounded",
    },
    HEAVENLY_DAO_SYSTEM
  );
  const after = session.graph.events().length;

  assert.equal(after, before);
  assert.match(experience.narration.prose, /Resolution status/);
  assert.equal(experience.system?.profile.canMutateCanon, false);
  assert.ok((experience.system?.notices.length ?? 0) >= 1);
});

test("a silent world can have narration without a System", async () => {
  const session = createXianxiaAgencySession();
  const proposal = proposeXianxiaTurn(session, intent(session));
  const turn = commitXianxiaTurn(session, proposal, "player:test");

  const experience = await projectXianxiaExperience(
    session,
    turn,
    new DeterministicXianxiaNarrator(),
    {
      id: "lens:plain",
      voice: "literary",
      person: "third",
      tense: "past",
      omniscience: "bounded",
    },
    null
  );

  assert.ok(experience.narration.prose.length > 0);
  assert.equal(experience.system, null);
});
