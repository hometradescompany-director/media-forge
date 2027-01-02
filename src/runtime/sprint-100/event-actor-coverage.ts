import { RealityGraph } from "../../reality-graph.js";
import { mutationTargetKey } from "../mutation-target.js";

export interface EventActorCoverageProjection {
  feature: "event-actor-coverage";
  total: number;
  buckets: Readonly<Record<string,number>>;
  subjects: readonly string[];
  findings: readonly string[];
}

function bump(r:Record<string,number>,k:string){r[k]=(r[k]??0)+1;}

export function projectEventActorCoverage(graph:RealityGraph):EventActorCoverageProjection{
  const events=graph.events();
  const buckets:Record<string,number>={};
  const subjects:string[]=[];
  const findings:string[]=[];
  for (const event of events) { const k=event.provenance.actorId ? "with-actor" : "without-actor"; bump(buckets,k); if(!event.provenance.actorId) subjects.push(event.id); }
  return {
    feature:"event-actor-coverage",
    total:events.length,
    buckets:Object.fromEntries(Object.entries(buckets).sort(([a],[b])=>a.localeCompare(b))),
    subjects:subjects.sort(),
    findings:findings.sort(),
  };
}
