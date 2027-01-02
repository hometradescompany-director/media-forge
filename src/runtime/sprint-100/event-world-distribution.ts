import { RealityGraph } from "../../reality-graph.js";
import { mutationTargetKey } from "../mutation-target.js";

export interface EventWorldDistributionProjection {
  feature: "event-world-distribution";
  total: number;
  buckets: Readonly<Record<string,number>>;
  subjects: readonly string[];
  findings: readonly string[];
}

function bump(r:Record<string,number>,k:string){r[k]=(r[k]??0)+1;}

export function projectEventWorldDistribution(graph:RealityGraph):EventWorldDistributionProjection{
  const events=graph.events();
  const buckets:Record<string,number>={};
  const subjects:string[]=[];
  const findings:string[]=[];
  for (const event of events) bump(buckets,event.worldId);
  return {
    feature:"event-world-distribution",
    total:events.length,
    buckets:Object.fromEntries(Object.entries(buckets).sort(([a],[b])=>a.localeCompare(b))),
    subjects:subjects.sort(),
    findings:findings.sort(),
  };
}
