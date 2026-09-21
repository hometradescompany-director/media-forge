import { RealityGraph } from "../../reality-graph.js";
import { mutationTargetKey } from "../mutation-target.js";
export interface EventReverseTimeProjection{feature:"event-reverse-time";total:number;buckets:Readonly<Record<string,number>>;subjects:readonly string[];findings:readonly string[];}
export function projectEventReverseTime(graph:RealityGraph):EventReverseTimeProjection{
 const events=graph.events();const buckets:Record<string,number>={};const subjects:string[]=[];const findings:string[]=[];
 for(const e of events){const a=Date.parse(e.occurredAt),b=Date.parse(e.recordedAt);if(Number.isFinite(a)&&Number.isFinite(b)&&b<a){subjects.push(e.id);findings.push(e.id+":recorded before occurred");}} buckets.reversed=subjects.length;
 return{feature:"event-reverse-time",total:events.length,buckets:Object.fromEntries(Object.entries(buckets).sort(([a],[b])=>a.localeCompare(b))),subjects:subjects.sort(),findings:findings.sort()};
}