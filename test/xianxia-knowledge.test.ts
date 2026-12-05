import assert from "node:assert/strict";
import test from "node:test";
import {
  createXianxiaAgencySession, frameOpenIntent, proposeXianxiaTurn,
  commitXianxiaOpenIntent, projectXianxiaKnowledge, projectXianxiaExperience,
  KNOWLEDGE_OBSERVATION, DeterministicXianxiaNarrator, HEAVENLY_DAO_SYSTEM,
} from "../src/index.js";
import { restoreXianxiaAgencySession, serializeXianxiaAgencySession } from "../src/genres/xianxia/persistence.js";

const lens = {id:"bounded",voice:"terse",person:"second",tense:"present",omniscience:"bounded"} as const;
function observe(session: ReturnType<typeof createXianxiaAgencySession>, id: string, overrides: Record<string,unknown> = {}) {
  session.graph.append({
    id, worldId: session.worldId, occurredAt:"2026-09-20T00:00:00Z", recordedAt:"2026-09-20T00:00:00Z",
    provenance:{sourceType:"system",sourceId:"test"},
    mutation:{type:"upsert_node",node:{id:"observation:"+id,kind:"event",name:"Observation",
      status:"canonical",version:1,attributes:{knowledgeObservation:{
        contract:KNOWLEDGE_OBSERVATION, observerId:session.ids.protagonistId, sceneId:"scene:library",
        subjectId:session.ids.rivalId,field:"qi",sourceEventId:"event:seed:rival",...overrides,
      }}}},
  });
}
function turn(session: ReturnType<typeof createXianxiaAgencySession>) {
  return commitXianxiaOpenIntent(session, proposeXianxiaTurn(session, frameOpenIntent({
    id:"intent:library",worldId:session.worldId,sceneId:"scene:library",
    actorId:session.ids.protagonistId,sourceText:"Establish a library.",sourceId:"player:test",
  })), "player:test");
}
test("only explicit canonical observations become bounded knowledge; raw hidden fields stay withheld", async () => {
  const session = createXianxiaAgencySession();
  observe(session,"known");
  observe(session,"other-observer",{observerId:"someone:else"});
  observe(session,"other-scene",{sceneId:"scene:elsewhere"});
  observe(session,"private-field",{field:"secrecy"});
  observe(session,"false-source",{sourceEventId:"event:seed:protagonist"});
  const committed = turn(session);
  const before = session.graph.events();
  const knowledge = projectXianxiaKnowledge(session, committed);
  assert.equal(knowledge.facts.length,1);
  assert.equal(knowledge.facts[0]?.value,4);
  assert.equal(knowledge.facts[0]?.observationEventId,"known");
  const result = await projectXianxiaExperience(session,committed,new DeterministicXianxiaNarrator(),lens,HEAVENLY_DAO_SYSTEM);
  assert.match(result.narration.prose,/Observed character 1 — qi: 4/);
  assert.doesNotMatch(result.narration.prose,/secrecy|Wei Rong|event:seed/);
  assert.ok(result.narration.sourceEventIds.includes("known"));
  const notices = result.system?.notices.filter(notice => notice.capability === "observation");
  assert.equal(notices?.length, 1);
  assert.deepEqual(notices?.[0]?.sourceEventIds, ["event:seed:rival", "known"]);
  assert.match(notices?.[0]?.body ?? "", /last observed/);
  assert.deepEqual(session.graph.events(),before);
});
test("knowledge remains historical after subject changes and save replay", () => {
  const session = createXianxiaAgencySession();
  observe(session,"known");
  const rival = session.graph.node(session.ids.rivalId)!;
  session.graph.append({
    id:"new-rival-state",worldId:session.worldId,occurredAt:"2026-09-20T00:00:00Z",recordedAt:"2026-09-20T00:00:00Z",
    provenance:{sourceType:"system",sourceId:"test"},
    mutation:{type:"upsert_node",node:{...rival,version:2,attributes:{...rival.attributes,qi:99}}},
  });
  observe(session,"stale-source");
  const committed = turn(session);
  const expected = projectXianxiaKnowledge(session,committed);
  assert.equal(expected.facts[0]?.value,4);
  assert.equal(expected.facts[0]?.observationEventId,"known");
  const restored = restoreXianxiaAgencySession(serializeXianxiaAgencySession(session));
  assert.deepEqual(projectXianxiaKnowledge(restored,committed),expected);
});
test("no observation means no other-character disclosure under any bounded person", async () => {
  const session = createXianxiaAgencySession();
  const committed = turn(session);
  for (const person of ["first","second","third"] as const) {
    const result = await projectXianxiaExperience(session,committed,new DeterministicXianxiaNarrator(),{...lens,person},null);
    assert.deepEqual(result.narration.immutableFacts,["Resolution status: deferred"]);
  }
});
