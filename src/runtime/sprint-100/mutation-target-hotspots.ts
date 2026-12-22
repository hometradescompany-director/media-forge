import { RealityGraph } from "../../reality-graph.js";
import { mutationTargetKey } from "../mutation-target.js";
export interface MutationTargetHotspotsProjection{feature:"mutation-target-hotspots";total:number;buckets:Readonly<Record<string,number>>;subjects:readonly string[];findings:readonly string[];}
export function projectMutationTargetHotspots(graph:RealityGraph):MutationTargetHotspotsProjection{
 const events=graph.events();const buckets:Record<string,number>={};const subjects:string[]=[];const findings:string[]=[];
 for(const e of events){const k=mutationTargetKey(e.mutation);buckets[k]=(buckets[k]??0)+1;}for(const [k,v] of Object.entries(buckets))if(v>1)subjects.push(k+":"+v);
 return{feature:"mutation-target-hotspots",total:events.length,buckets:Object.fromEntries(Object.entries(buckets).sort(([a],[b])=>a.localeCompare(b))),subjects:subjects.sort(),findings:findings.sort()};
}