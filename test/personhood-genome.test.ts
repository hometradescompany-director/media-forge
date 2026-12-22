import assert from "node:assert/strict";
import test from "node:test";
import type { RealityEvent, TruthStatus } from "../src/contracts.js";
import { RealityGraph } from "../src/reality-graph.js";
import { replayRealityEvents, parseRealityEvents, serializeRealityEvents } from "../src/runtime/replay.js";
import {
  PERSONHOOD_GENOME, PERSONHOOD_AXES, projectPersonhoodGenome, evaluateMiddleWay,
  type PersonhoodAxis,
} from "../src/runtime/personhood-genome.js";

const worldId = "world:palace";
const subjectId = "character:player";
const originalTime = "2026-12-22T00:00:00Z";
function event(id: string, mutation: RealityEvent["mutation"], world = worldId): RealityEvent {
  return { id, worldId: world, occurredAt: originalTime, recordedAt: originalTime,
    provenance: { sourceType: "system", sourceId: "test:world-resolver" }, mutation };
}
function seed(): RealityGraph {
  const graph = new RealityGraph();
  graph.append(event("seed", { type: "upsert_node", node: {
    id: subjectId, kind: "character", name: "Player", status: "canonical",
    attributes: { age: 80, xp: 100000, realm: "Elder", standing: 99 }, version: 1,
  }}));
  graph.append(event("experience", { type: "upsert_node", node: {
    id: "event:experience", kind: "event", name: "Experience", status: "canonical",
    attributes: { actorId: subjectId }, version: 1,
  }}));
  return graph;
}
function assessment(
  graph: RealityGraph, id: string, axis: PersonhoodAxis, level: number,
  evidenceEventIds: string[] = ["experience"], status: TruthStatus = "canonical",
  world = worldId
) {
  graph.append(event(id, { type: "upsert_node", node: {
    id: "assessment:" + id, kind: "event", name: "Assessment", status, version: 1,
    attributes: { personhoodAssessment: {
      contract: PERSONHOOD_GENOME, subjectId, axis, level, evidenceEventIds,
    }},
  }}, world));
}
function project(graph: RealityGraph) {
  return projectPersonhoodGenome(graph, worldId, subjectId);
}

test("age, XP, realm and standing never infer any axis", () => {
  assert.deepEqual(project(seed()).axes, {
    maturity: null, wisdom: null, capability: null, compassion: null,
  });
});
test("four orthogonal axes preserve independent levels including genuine zero", () => {
  const graph = seed();
  for (const [index, axis] of PERSONHOOD_AXES.entries()) {
    assessment(graph, "a:" + axis, axis, index * 7);
  }
  const before = project(graph);
  assert.deepEqual(PERSONHOOD_AXES.map(axis => before.axes[axis]?.level), [0, 7, 14, 21]);
  assessment(graph, "new:wisdom", "wisdom", 2);
  const after = project(graph);
  assert.equal(after.axes.wisdom?.level, 2);
  assert.deepEqual(after.axes.capability, before.axes.capability);
  assert.deepEqual(after.axes.maturity, before.axes.maturity);
  assert.deepEqual(after.axes.compassion, before.axes.compassion);
  assert.equal(after.canMutateCanon, false);
  assert.equal(graph.events().length, 7);
});
test("invalid, candidate, duplicate, future and foreign-world evidence cannot change axes", () => {
  const graph = seed();
  assessment(graph, "good", "capability", 9);
  assessment(graph, "candidate", "capability", 99, ["experience"], "candidate");
  assessment(graph, "missing", "capability", 99, ["later"]);
  assessment(graph, "duplicate", "capability", 99, ["experience", "experience"]);
  assessment(graph, "negative", "capability", -1);
  assessment(graph, "fractional", "capability", 1.5);
  assessment(graph, "self", "capability", 99, ["good"]);
  assessment(graph, "foreign", "capability", 99, ["experience"], "canonical", "world:other");
  graph.append(event("foreign-evidence", { type: "upsert_node", node: {
    id: "event:foreign", kind: "event", name: "Foreign", status: "canonical",
    attributes: { actorId: subjectId }, version: 1,
  }}, "world:other"));
  assessment(graph, "foreign-source", "capability", 99, ["foreign-evidence"]);
  graph.append(event("other-person", { type: "upsert_node", node: {
    id: "event:other", kind: "event", name: "Other", status: "canonical",
    attributes: { actorId: "character:other" }, version: 1,
  }}));
  assessment(graph, "other-subject", "capability", 99, ["other-person"]);
  assert.equal(project(graph).axes.capability?.level, 9);
});
test("append-only corrections preserve a historical frontier and replay deterministically", () => {
  const graph = seed();
  assessment(graph, "a", "wisdom", 4);
  const earlier = graph.events();
  assessment(graph, "b", "wisdom", 8);
  const actual = project(graph);
  assert.equal(project(replayRealityEvents(earlier)).axes.wisdom?.level, 4);
  assert.equal(actual.axes.wisdom?.level, 8);
  assert.deepEqual(project(replayRealityEvents(parseRealityEvents(serializeRealityEvents(graph.events())))), actual);
  assert.deepEqual(graph.events().slice(0, earlier.length), earlier);
  graph.append(event("supersede", { type: "supersede_node", nodeId: "assessment:b", byNodeId: "assessment:a" }));
  assert.equal(project(graph).axes.wisdom?.level, 4);
});
test("Middle Way incubates only in a valid finite window; due means review not autoextend", () => {
  const base = { evidence: "insufficient", urgentProtectiveNeed: false,
    now: 10, incubation: { openedAt: 8, reviewAt: 12 } } as const;
  assert.equal(evaluateMiddleWay(base), "incubate");
  assert.equal(evaluateMiddleWay({ ...base, now: 12 }), "review_required");
  assert.equal(evaluateMiddleWay({ ...base, incubation: null }), "review_required");
  assert.equal(evaluateMiddleWay({ ...base, incubation: { openedAt: 11, reviewAt: 12 } }), "review_required");
  assert.equal(evaluateMiddleWay({ ...base, incubation: { openedAt: 8, reviewAt: 8 } }), "review_required");
  assert.equal(evaluateMiddleWay({ ...base, evidence: "sufficient" }), "decide");
  assert.equal(evaluateMiddleWay({ ...base, urgentProtectiveNeed: true }), "protect_now");
  assert.equal(evaluateMiddleWay({ ...base, now: 12, urgentProtectiveNeed: true }), "protect_now");
  assert.throws(() => evaluateMiddleWay({ ...base, now: -1 }), /world tick/);
});

import { createXianxiaAgencySession } from "../src/genres/xianxia/agency.js";
import { frameOpenIntent } from "../src/runtime/open-intent.js";
import { proposeXianxiaTurn, commitXianxiaOpenIntent } from "../src/genres/xianxia/turn.js";
import { HEAVENLY_DAO_SYSTEM, projectXianxiaSystem } from "../src/genres/xianxia/system.js";

test("actual Xianxia status renders only the protagonist's genome at the committed frontier", () => {
  const session = createXianxiaAgencySession();
  function assess(id: string, actorId: string, axis: PersonhoodAxis, level: number, source: string) {
    session.graph.append(event(id, { type: "upsert_node", node: {
      id: "assessment:" + id, kind: "event", status: "canonical", name: "Assessment", version: 1,
      attributes: { personhoodAssessment: {
        contract: PERSONHOOD_GENOME, subjectId: actorId, axis, level, evidenceEventIds: [source],
      }},
    }}, session.worldId));
  }
  assess("player-wisdom", session.ids.protagonistId, "wisdom", 5, "event:seed:protagonist");
  assess("rival-capability", session.ids.rivalId, "capability", 999, "event:seed:rival");
  const turn = commitXianxiaOpenIntent(session, proposeXianxiaTurn(session, frameOpenIntent({
    id: "intent:genome-library", worldId: session.worldId, sceneId: "scene:library",
    actorId: session.ids.protagonistId, sourceText: "Establish a library.", sourceId: "player:test",
  })), "player:test");
  assess("later-wisdom", session.ids.protagonistId, "wisdom", 10, "event:seed:protagonist");
  const before = session.graph.events();
  const status = projectXianxiaSystem(session, turn, HEAVENLY_DAO_SYSTEM).notices.find(n => n.capability === "status");
  assert.ok(status);
  assert.match(status.body, /Maturity: unassessed · Wisdom: 5 · Capability: unassessed · Compassion: unassessed/);
  assert.ok(status.sourceEventIds.includes("player-wisdom"));
  assert.ok(!status.sourceEventIds.includes("later-wisdom"));
  assert.ok(!status.sourceEventIds.includes("rival-capability"));
  assert.deepEqual(session.graph.events(), before);
});
