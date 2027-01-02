import { RealityGraph } from "../../reality-graph.js";
import { mutationTargetKey } from "../mutation-target.js";

export interface EventRecordingLagProjection {
  feature: "event-recording-lag";
  total: number;
  buckets: Readonly<Record<string,number>>;
  subjects: readonly string[];
  findings: readonly string[];
}

function bump(r:Record<string,number>,k:string){r[k]=(r[k]??0)+1;}

export function projectEventRecordingLag(graph:RealityGraph):EventRecordingLagProjection{
  const events=graph.events();
  const buckets:Record<string,number>={};
  const subjects:string[]=[];
  const findings:string[]=[];
  for (const event of events) { const a=Date.parse(event.occurredAt); const b=Date.parse(event.recordedAt); if(!Number.isFinite(a)||!Number.isFinite(b)){findings.push(event.id+":invalid-time");continue;} const lag=b-a; const k=lag<0?"negative":lag===0?"zero":lag<1000?"subsecond":lag<60000?"under-minute":"minute-plus"; bump(buckets,k); if(lag<0) subjects.push(event.id); }
  return {
    feature:"event-recording-lag",
    total:events.length,
    buckets:Object.fromEntries(Object.entries(buckets).sort(([a],[b])=>a.localeCompare(b))),
    subjects:subjects.sort(),
    findings:findings.sort(),
  };
}
