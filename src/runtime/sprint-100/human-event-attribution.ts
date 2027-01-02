import { RealityGraph } from "../../reality-graph.js";
import { mutationTargetKey } from "../mutation-target.js";
export interface HumanEventAttributionProjection{feature:"human-event-attribution";total:number;buckets:Readonly<Record<string,number>>;subjects:readonly string[];findings:readonly string[];}
export function projectHumanEventAttribution(graph:RealityGraph):HumanEventAttributionProjection{
 const events=graph.events();const buckets:Record<string,number>={};const subjects:string[]=[];const findings:string[]=[];
 for(const e of events){if(e.provenance.sourceType==="human"){const k=e.provenance.actorId?"attributed":"unattributed";buckets[k]=(buckets[k]??0)+1;if(!e.provenance.actorId)subjects.push(e.id);}}
 return{feature:"human-event-attribution",total:events.length,buckets:Object.fromEntries(Object.entries(buckets).sort(([a],[b])=>a.localeCompare(b))),subjects:subjects.sort(),findings:findings.sort()};
}