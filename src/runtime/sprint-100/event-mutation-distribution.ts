import { RealityGraph } from "../../reality-graph.js";
import { mutationTargetKey } from "../mutation-target.js";

export interface EventMutationDistributionProjection {
  feature: "event-mutation-distribution";
  total: number;
  buckets: Readonly<Record<string,number>>;
  subjects: readonly string[];
  findings: readonly string[];
}

function bump(r:Record<string,number>,k:string){r[k]=(r[k]??0)+1;}

export function projectEventMutationDistribution(graph:RealityGraph):EventMutationDistributionProjection{
  const events=graph.events();
  const buckets:Record<string,number>={};
  const subjects:string[]=[];
  const findings:string[]=[];
  for (const event of events) bump(buckets,event.mutation.type);
  return {
    feature:"event-mutation-distribution",
    total:events.length,
    buckets:Object.fromEntries(Object.entries(buckets).sort(([a],[b])=>a.localeCompare(b))),
    subjects:subjects.sort(),
    findings:findings.sort(),
  };
}
