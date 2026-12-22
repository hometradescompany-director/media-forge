import { RealityGraph } from "../../reality-graph.js";
import { mutationTargetKey } from "../mutation-target.js";
export interface SystemEventAttributionProjection{feature:"system-event-attribution";total:number;buckets:Readonly<Record<string,number>>;subjects:readonly string[];findings:readonly string[];}
export function projectSystemEventAttribution(graph:RealityGraph):SystemEventAttributionProjection{
 const events=graph.events();const buckets:Record<string,number>={};const subjects:string[]=[];const findings:string[]=[];
 for(const e of events){if(e.provenance.sourceType==="system"){const k=e.provenance.sourceId.trim()?"attributed":"unattributed";buckets[k]=(buckets[k]??0)+1;if(!e.provenance.sourceId.trim())subjects.push(e.id);}}
 return{feature:"system-event-attribution",total:events.length,buckets:Object.fromEntries(Object.entries(buckets).sort(([a],[b])=>a.localeCompare(b))),subjects:subjects.sort(),findings:findings.sort()};
}