import assert from "node:assert/strict";
import test from "node:test";
import type { TruthStatus } from "../src/contracts.js";
import { replayRealityEvents, parseRealityEvents, serializeRealityEvents } from "../src/runtime/replay.js";
import { PERSONHOOD_GENOME, PERSONHOOD_AXES, type PersonhoodAxis } from "../src/runtime/personhood-genome.js";
import {
  GAME_GENOME_INHERITANCE, inheritGameGenome, projectGameInstanceGenome, createPalaceGenomeInstance,
  type GameGenomeInstance, type GameGenomeGrant,
} from "../src/runtime/game-genome-inheritance.js";
import { createXianxiaAgencySession } from "../src/genres/xianxia/agency.js";
import { frameOpenIntent } from "../src/runtime/open-intent.js";
import { proposeXianxiaTurn, commitXianxiaOpenIntent } from "../src/genres/xianxia/turn.js";
import { HEAVENLY_DAO_SYSTEM, projectXianxiaSystem } from "../src/genres/xianxia/system.js";

const at = "2026-12-22T01:00:00Z";
function append(instance: GameGenomeInstance, id: string, attrs: Record<string, unknown>,
  options: { human?: boolean; status?: TruthStatus } = {}) {
  instance.graph.append({
    id, worldId: instance.worldId, occurredAt: at, recordedAt: at,
    provenance: { sourceType: options.human ? "human" : "system", sourceId: "local:writer", actorId: instance.subjectId },
    mutation: { type: "upsert_node", node: {
      id: "node:" + id, kind: "event", name: "Event", status: options.status ?? "canonical", version: 1, attributes: attrs,
    }},
  });
}

function palace(): GameGenomeInstance {
  return createPalaceGenomeInstance("private:palace", "private:owner", "palace:seed", at);
}

function world() {
  const session = createXianxiaAgencySession("world:shared");
  const instance: GameGenomeInstance = {
    kind: "world", worldId: session.worldId, subjectId: session.ids.protagonistId, graph: session.graph,
  };
  return { session, instance };
}

function assess(instance: GameGenomeInstance, axis: PersonhoodAxis, level: number, label = axis as string) {
  const evidenceId = "private:evidence:" + label;
  append(instance, evidenceId, { actorId: instance.subjectId, sourceAssetIds: ["private:source-asset"], note: "PRIVATE ASSET CONTENT" });
  const assessmentEventId = "private:assessment:" + label;
  append(instance, assessmentEventId, { personhoodAssessment: {
    contract: PERSONHOOD_GENOME, subjectId: instance.subjectId, axis, level, evidenceEventIds: [evidenceId],
  }});
  return assessmentEventId;
}

function grant(source: GameGenomeInstance, dest: GameGenomeInstance, axes: GameGenomeGrant["assessments"],
  overrides: Partial<GameGenomeGrant> = {}, options: { human?: boolean; status?: TruthStatus } = { human: true }) {
  const id = "private:grant";
  append(source, id, { gameGenomeGrant: {
    contract: GAME_GENOME_INHERITANCE, transferRef: "opaque-transfer-ref-1234",
    sourceKind: source.kind, sourceSubjectId: source.subjectId,
    destinationKind: dest.kind, destinationWorldId: dest.worldId, destinationSubjectId: dest.subjectId,
    expiresAt: "2026-12-23T01:00:00Z", assessments: axes, ...overrides,
  }}, options);
  return id;
}

test("Palace and actual World consume the same genome; consented axes inherit with local lineage only", () => {
  const source = palace();
  const { session, instance: destination } = world();
  const sourceIds = PERSONHOOD_AXES.map((axis, index) => ({ axis, assessmentEventId: assess(source, axis, index * 5) }));
  const grantId = grant(source, destination, sourceIds);
  const oldSource = source.graph.events();
  const inherited = inheritGameGenome(source, destination, grantId, "world:resolver", at);
  assert.deepEqual(inherited.inheritedAxes, PERSONHOOD_AXES);
  assert.deepEqual(PERSONHOOD_AXES.map(axis => inherited.projection.axes[axis]?.level), [0, 5, 10, 15]);
  assert.deepEqual(projectGameInstanceGenome(source).axes.maturity?.level, 0);
  assert.deepEqual(source.graph.events(), oldSource);
  const encoded = serializeRealityEvents(destination.graph.events());
  for (const privateValue of ["private:palace", "private:owner", "private:grant", "private:assessment", "private:evidence", "private:source-asset", "PRIVATE ASSET CONTENT"]) {
    assert.ok(!encoded.includes(privateValue), privateValue);
  }
  assert.equal(projectGameInstanceGenome(destination).canMutateCanon, false);
  assert.deepEqual(projectGameInstanceGenome({ ...destination, graph: replayRealityEvents(parseRealityEvents(encoded)) }), inherited.projection);
  const turn = commitXianxiaOpenIntent(session, proposeXianxiaTurn(session, frameOpenIntent({
    id: "intent:inheritance-library", worldId: session.worldId, sceneId: "scene:library",
    actorId: session.ids.protagonistId, sourceText: "Establish a library.", sourceId: "player:test",
  })), "player:test");
  const status = projectXianxiaSystem(session, turn, HEAVENLY_DAO_SYSTEM).notices.find(n => n.capability === "status");
  assert.match(status?.body ?? "", /Maturity: 0 · Wisdom: 5 · Capability: 10 · Compassion: 15/);
});

test("World-to-Palace inherits only the chosen axis, without leaking other assessments", () => {
  const { instance: source } = world();
  const dest = palace();
  const wisdom = assess(source, "wisdom", 3);
  assess(source, "compassion", 7);
  const id = grant(source, dest, [{ axis: "wisdom", assessmentEventId: wisdom }]);
  const result = inheritGameGenome(source, dest, id, "palace:resolver", at);
  assert.equal(result.projection.axes.wisdom?.level, 3);
  assert.equal(result.projection.axes.compassion, null);
  assert.equal(result.projection.axes.capability, null);
  assert.equal(result.projection.axes.maturity, null);
  const before = dest.graph.events();
  assert.throws(() => inheritGameGenome(source, dest, id, "palace:resolver", at));
  assert.deepEqual(dest.graph.events(), before);
});

test("missing, expired, misbound or system-only grants fail without any destination writes", () => {
  for (const scenario of ["missing", "expired", "other-subject", "system-only", "candidate"] as const) {
    const source = palace();
    const { instance: dest } = world();
    const axis = { axis: "wisdom" as const, assessmentEventId: assess(source, "wisdom", 3) };
    const id = scenario === "missing" ? "absent" : grant(source, dest, [axis],
      scenario === "expired" ? { expiresAt: at } : scenario === "other-subject" ? { destinationSubjectId: "other" } : {},
      scenario === "system-only" ? { human: false } : scenario === "candidate" ? { human: true, status: "candidate" } : { human: true });
    const before = dest.graph.events();
    assert.throws(() => inheritGameGenome(source, dest, id, "world:resolver", at));
    assert.deepEqual(dest.graph.events(), before);
  }
});

test("stale, revoked and conflicting grants do not override or partially import axes", () => {
  for (const scenario of ["stale", "revoked", "conflict"] as const) {
    const source = palace();
    const { instance: dest } = world();
    const wisdom = assess(source, "wisdom", 3);
    const capability = assess(source, "capability", 5);
    const id = grant(source, dest, [{ axis: "wisdom", assessmentEventId: wisdom }, { axis: "capability", assessmentEventId: capability }]);
    if (scenario === "stale") assess(source, "capability", 9, "new-capability");
    if (scenario === "conflict") assess(dest, "capability", 11);
    if (scenario === "revoked") {
      append(source, "revocation", { actorId: source.subjectId });
      source.graph.append({
        id: "revoke:grant", worldId: source.worldId, occurredAt: at, recordedAt: at,
        provenance: { sourceType: "human", sourceId: "consent:revocation", actorId: source.subjectId },
        mutation: { type: "supersede_node", nodeId: "node:" + id, byNodeId: "node:revocation" },
      });
    }
    const before = dest.graph.events();
    assert.throws(() => inheritGameGenome(source, dest, id, "world:resolver", at));
    assert.deepEqual(dest.graph.events(), before);
  }
});

test("instance separation and unassessed axes cannot be forged into a transfer", () => {
  const source = palace();
  const { instance: dest } = world();
  const id = grant(source, dest, [{ axis: "maturity", assessmentEventId: "missing" }]);
  assert.throws(() => inheritGameGenome(source, dest, id, "world:resolver", at), /current/);
  assert.throws(() => inheritGameGenome(source, { ...source, kind: "world" }, id, "world:resolver", at), /separate/);
  assert.throws(() => inheritGameGenome(source, { ...dest, kind: "palace" }, id, "world:resolver", at), /separate/);
});

test("local Palace starts with the four unassessed axes and no imposed authority", () => {
  const instance = palace();
  assert.equal(instance.kind, "palace");
  assert.deepEqual(projectGameInstanceGenome(instance).axes, {
    maturity: null, wisdom: null, capability: null, compassion: null,
  });
  assert.deepEqual(instance.graph.node(instance.subjectId)?.attributes, {});
});
