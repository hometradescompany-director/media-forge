import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import { createXianxiaAgencySession } from "../src/genres/xianxia/agency.js";
import { commitEducationTrial, evaluateLesson, LESSONS, CURRICULUM_SHA256 } from "../src/genres/xianxia/education.js";
import { restoreXianxiaAgencySession, serializeXianxiaAgencySession } from "../src/genres/xianxia/persistence.js";
import { projectPersonhoodGenome } from "../src/runtime/personhood-genome.js";
const at="2027-01-01T00:00:00+10:00";
const cases: [string,number,number][]=[["identity",3,2],["becoming",5,7],["continuity",4,14],["affinity",3,4],["emergence",3,1],["cycles",5,1],["cultivation",4,4],["potentiality",6,4],["stewardship",4,6]];
for (const [id,input,expected] of cases) {
  test(id+" — deterministic match and falsification",()=>{
    assert.equal(evaluateLesson(id,input,expected).passed,true);
    assert.equal(evaluateLesson(id,input,expected+1).passed,false);
    assert.deepEqual(evaluateLesson(id,input,expected),evaluateLesson(id,input,expected));
  });
}
test("all bounds fail closed, including unknown lessons",()=>{
  for(const l of LESSONS) {
    assert.throws(()=>evaluateLesson(l.id,l.min-1,0));
    assert.throws(()=>evaluateLesson(l.id,l.max+1,0));
    assert.throws(()=>evaluateLesson(l.id,l.min,NaN));
    assert.throws(()=>evaluateLesson(l.id,l.min+0.5,0));
  }
  assert.throws(()=>evaluateLesson("unknown",1,1));
});
test("conservation, inverse square, cycle, and emergence edge cases",()=>{
  for(let n=0;n<=12;n++) assert.equal(evaluateLesson("becoming",n,0).outcome+n,12);
  assert.equal(evaluateLesson("affinity",2,0).outcome,9);
  assert.equal(evaluateLesson("affinity",4,0).outcome,2.25);
  assert.equal(evaluateLesson("cycles",3,0).outcome,-1);
  assert.equal(evaluateLesson("cycles",7,0).outcome,-1);
  assert.equal(evaluateLesson("emergence",7,0).outcome,3);
  assert.equal(evaluateLesson("emergence",0,0).outcome,0);
});
test("preview/refusal leaves canon intact; both outcomes preserve event evidence",()=>{
  const s=createXianxiaAgencySession();
  const before=s.graph.snapshot();
  evaluateLesson("becoming",5,7);
  assert.throws(()=>commitEducationTrial(s,"becoming",5,7,false,at));
  assert.throws(()=>commitEducationTrial(s,"becoming",-1,7,true,at));
  assert.deepEqual(s.graph.snapshot(),before);
  const good=commitEducationTrial(s,"becoming",5,7,true,at);
  const bad=commitEducationTrial(s,"becoming",5,1,true,at);
  assert.notEqual(good.eventId,bad.eventId);
  assert.equal(bad.result.passed,false);
  assert.equal(s.graph.events().length,before.eventCount+2);
  assert.deepEqual(s.graph.node(s.ids.protagonistId),before.nodes.find(n=>n.id===s.ids.protagonistId));
  assert.equal(projectPersonhoodGenome(s.graph,s.worldId,s.ids.protagonistId).axes.wisdom,null);
  const restored=restoreXianxiaAgencySession(serializeXianxiaAgencySession(s));
  assert.deepEqual(restored.graph.snapshot(),s.graph.snapshot());
  assert.deepEqual(restored.graph.events(),s.graph.events());
});

test("canonical curriculum bytes and recorded ancestry are pinned",()=>{
  const hash=createHash("sha256").update(readFileSync(new URL("../src/education/curriculum.ts",import.meta.url))).digest("hex");
  assert.equal(hash,CURRICULUM_SHA256);
  const s=createXianxiaAgencySession();
  const receipt=commitEducationTrial(s,"affinity",3,4,true,at);
  const event=s.graph.events().find(e=>e.id===receipt.eventId);
  assert.ok(event && event.mutation.type==="upsert_node");
  const evidence=event.mutation.node.attributes.educationTrial as Record<string,unknown>;
  assert.equal(evidence.curriculumSha256,hash);
  assert.equal(evidence.philosophySource,LESSONS.find(l=>l.id==="affinity")!.philosophySource);
  assert.equal(evidence.scienceSource,LESSONS.find(l=>l.id==="affinity")!.scienceSource);
});
