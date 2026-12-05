import assert from "node:assert/strict";
import test from "node:test";
import { restoreXianxiaAgencySession, serializeXianxiaAgencySession } from "../src/genres/xianxia/persistence.js";

import {
  DeterministicXianxiaNarrator,
  HEAVENLY_DAO_SYSTEM,
  commitXianxiaTurn,
  createXianxiaAgencySession,
  projectXianxiaExperience,
  proposeXianxiaTurn,
  frameOpenIntent,
  commitXianxiaOpenIntent,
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

const boundedLens = {
  id: "lens:bounded", voice: "terse", person: "second", tense: "present",
  omniscience: "bounded",
} as const;

test("bounded narrator receives no raw facts, signals, directives or event ids", async () => {
  const session = createXianxiaAgencySession();
  const turn = commitXianxiaTurn(session, proposeXianxiaTurn(session, intent(session)), "player:test");
  const before = structuredClone(turn);
  const history = session.graph.events();
  const result = await projectXianxiaExperience(session, turn, {
    async narrate(packet) {
      assert.deepEqual(packet.immutableFacts, ["Resolution status: committed"]);
      assert.deepEqual(packet.narrativeSignals, []);
      assert.deepEqual(packet.authorDirectives, []);
      assert.deepEqual(packet.sourceEventIds, []);
      (packet.immutableFacts as string[]).push("fabricated");
      return "A moment passes.";
    }
  }, boundedLens, HEAVENLY_DAO_SYSTEM);
  assert.equal(result.narration.prose, "A moment passes.");
  assert.deepEqual(result.narration.immutableFacts, ["Resolution status: committed"]);
  assert.deepEqual(turn, before);
  assert.deepEqual(session.graph.events(), history);
  assert.ok(result.system?.notices.every(notice => notice.capability === "status"));
});

test("failed or empty narrator falls back deterministically", async () => {
  const session = createXianxiaAgencySession();
  const turn = commitXianxiaTurn(session, proposeXianxiaTurn(session, intent(session)), "player:test");
  const a = await projectXianxiaExperience(session, turn, {
    async narrate() { throw new Error("offline"); }
  }, boundedLens, null);
  const b = await projectXianxiaExperience(session, turn, {
    async narrate() { return " "; }
  }, boundedLens, null);
  assert.deepEqual(a, b);
  assert.equal(a.narration.prose, "Resolution status: committed.");
});

test("projection rejects missing and truncated receipt lineage", async () => {
  const session = createXianxiaAgencySession();
  const turn = commitXianxiaTurn(session, proposeXianxiaTurn(session, intent(session)), "player:test");
  const missing = structuredClone(turn);
  missing.receipt.intentEventId = "absent";
  await assert.rejects(projectXianxiaExperience(session, missing, new DeterministicXianxiaNarrator(), boundedLens, null), /receipt/);
  const truncated = structuredClone(turn);
  assert.ok(truncated.receipt.effectEventIds.length > 0);
  truncated.receipt.effectEventIds = [];
  truncated.packet.sourceEventIds = [truncated.receipt.intentEventId];
  await assert.rejects(projectXianxiaExperience(session, truncated, new DeterministicXianxiaNarrator(), boundedLens, null), /effect span/);
});

test("historical System state remains identical after later canon and save replay", async () => {
  const session = createXianxiaAgencySession();
  const turn = commitXianxiaTurn(session, proposeXianxiaTurn(session, intent(session)), "player:test");
  const before = await projectXianxiaExperience(session, turn, new DeterministicXianxiaNarrator(), boundedLens, HEAVENLY_DAO_SYSTEM);
  const actor = session.graph.node(session.ids.protagonistId)!;
  session.graph.append({
    id: "event:later", worldId: session.worldId, occurredAt: "2026-09-21T00:00:00Z",
    recordedAt: "2026-09-21T00:00:00Z", provenance: {sourceType:"human",sourceId:"test"},
    mutation: {type:"upsert_node",node:{...actor,version:actor.version+1,attributes:{...actor.attributes,qi:999}}},
  });
  const restored = restoreXianxiaAgencySession(serializeXianxiaAgencySession(session));
  const after = await projectXianxiaExperience(restored, turn, new DeterministicXianxiaNarrator(), boundedLens, HEAVENLY_DAO_SYSTEM);
  assert.deepEqual(after, before);
  assert.doesNotMatch(after.system?.notices[0]?.body ?? "", /999/);
});

test("deferred endeavour remains deferred in the player projection", async () => {
  const session = createXianxiaAgencySession();
  const frame = frameOpenIntent({id:"intent:library",worldId:session.worldId,sceneId:"scene:library",
    actorId:session.ids.protagonistId,sourceText:"Establish a library.",sourceId:"player:test"});
  const turn = commitXianxiaOpenIntent(session, proposeXianxiaTurn(session, frame), "player:test");
  const result = await projectXianxiaExperience(session, turn, new DeterministicXianxiaNarrator(), boundedLens, null);
  assert.equal(result.narration.prose, "Resolution status: deferred.");
  assert.equal(session.graph.node(turn.receipt.endeavourNodeId)?.attributes.standing, "open");
});
