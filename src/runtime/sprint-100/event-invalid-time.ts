import { RealityGraph } from "../../reality-graph.js";
import { mutationTargetKey } from "../mutation-target.js";
export interface EventInvalidTimeProjection{feature:"event-invalid-time";total:number;buckets:Readonly<Record<string,number>>;subjects:readonly string[];findings:readonly string[];}
export function projectEventInvalidTime(graph:RealityGraph):EventInvalidTimeProjection{
 const events=graph.events();const buckets:Record<string,number>={};const subjects:string[]=[];const findings:string[]=[];
 for(const e of events){if(!Number.isFinite(Date.parse(e.occurredAt))||!Number.isFinite(Date.parse(e.recordedAt))){subjects.push(e.id);findings.push(e.id+":invalid timestamp");}} buckets.invalid=subjects.length;
 return{feature:"event-invalid-time",total:events.length,buckets:Object.fromEntries(Object.entries(buckets).sort(([a],[b])=>a.localeCompare(b))),subjects:subjects.sort(),findings:findings.sort()};
}