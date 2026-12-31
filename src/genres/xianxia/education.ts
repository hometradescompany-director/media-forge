import { CURRICULUM, LESSONS, evaluateLesson, type Result } from "../../education/curriculum.js";
import type { XianxiaAgencySession } from "./agency.js";

export { LESSONS, evaluateLesson };
export const CURRICULUM_SHA256 = "6765a5652797f0d5f1468f84cd14ea0d084414d7fc9027b0913cdf3936f3a304" as const;
export const EDUCATION_EVIDENCE = "XianxiaEducationTrial/v1" as const;
export interface EducationReceipt { contract: typeof EDUCATION_EVIDENCE; eventId: string; result: Result; }

/** Called only by the explicitly confirming local player surface. Exercise
 * observations are canonical game events, not assessments, XP or authority.
 * Both unsuccessful and successful experiments are part of the chronicle. */
export function commitEducationTrial(
  session: XianxiaAgencySession, id: string, input: number, prediction: number,
  confirmed: boolean, at: string
): EducationReceipt {
  if (confirmed !== true) throw new Error("Explicit confirmation required");
  if (!Number.isFinite(Date.parse(at))) throw new Error("Invalid trial timestamp");
  const result = evaluateLesson(id,input,prediction);
  const actor = session.graph.node(session.ids.protagonistId);
  if (!actor || actor.kind !== "character" || actor.status !== "canonical") throw new Error("Missing canonical learner");
  const lesson = LESSONS.find(l=>l.id===id)!;
  const eventId = "education:trial:" + (session.graph.events().length+1);
  session.graph.append({
    id:eventId, worldId:session.worldId, occurredAt:at, recordedAt:at,
    provenance:{sourceType:"system",sourceId:CURRICULUM,actorId:actor.id},
    mutation:{type:"upsert_node",node:{
      id:"event:"+eventId,kind:"event",name:lesson.lore,status:"canonical",version:1,
      attributes:{actorId:actor.id,educationTrial:{contract:EDUCATION_EVIDENCE,curriculumSha256:CURRICULUM_SHA256,result,
        philosophySource:lesson.philosophySource,scienceSource:lesson.scienceSource,modelBoundary:lesson.boundary}},
    }},
  });
  return {contract:EDUCATION_EVIDENCE,eventId,result};
}
