import { RealityGraph } from "../../reality-graph.js";
export interface WorldHealthSummaryProjection {
  feature: "world-health-summary";
  metrics: Readonly<Record<string,number|boolean|string>>;
  subjects?: readonly string[];
  findings: readonly string[];
}
export function projectWorldHealthSummary(graph:RealityGraph):WorldHealthSummaryProjection{const snap=graph.snapshot();const events=graph.events();const contradictions=snap.edges.filter(e=>e.kind==="contradicts"&&e.status!=="superseded").length;const candidates=snap.nodes.filter(n=>n.status==="candidate").length;const generated=snap.nodes.filter(n=>n.status==="generated").length;const unresolved=contradictions;return{feature:"world-health-summary",metrics:{events:events.length,nodes:snap.nodes.length,edges:snap.edges.length,candidates,generated,contradictions},findings:[...(unresolved>0?["active contradiction edges present"]:[]),...(candidates>0?["candidate nodes awaiting disposition"]:[])]};}
