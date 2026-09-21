import { RealityGraph } from "../../reality-graph.js";
export interface TruthStateSummaryProjection {
  feature: "truth-state-summary";
  metrics: Readonly<Record<string,number|boolean|string>>;
  subjects?: readonly string[];
  findings: readonly string[];
}
export function projectTruthStateSummary(graph:RealityGraph):TruthStateSummaryProjection{const snap=graph.snapshot();const counts:Record<string,number>={};for(const n of snap.nodes)counts["node:"+n.status]=(counts["node:"+n.status]??0)+1;for(const e of snap.edges)counts["edge:"+e.status]=(counts["edge:"+e.status]??0)+1;return{feature:"truth-state-summary",metrics:Object.fromEntries(Object.entries(counts).sort(([a],[b])=>a.localeCompare(b))),findings:[]};}
