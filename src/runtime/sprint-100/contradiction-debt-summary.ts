import { RealityGraph } from "../../reality-graph.js";
export interface ContradictionDebtSummaryProjection {
  feature: "contradiction-debt-summary";
  metrics: Readonly<Record<string,number|boolean|string>>;
  subjects?: readonly string[];
  findings: readonly string[];
}
export function projectContradictionDebtSummary(graph:RealityGraph):ContradictionDebtSummaryProjection{const snap=graph.snapshot();const contradictions=snap.edges.filter(e=>e.kind==="contradicts"&&e.status!=="superseded");const resolutionRefs=new Set(snap.edges.filter(e=>e.kind==="resolves"&&e.status!=="superseded").map(e=>String(e.attributes?.contradictionEdgeId??"")));const unresolved=contradictions.filter(e=>!resolutionRefs.has(e.id)).map(e=>e.id).sort();return{feature:"contradiction-debt-summary",metrics:{contradictions:contradictions.length,resolved:contradictions.length-unresolved.length,unresolved:unresolved.length},subjects:unresolved,findings:unresolved.map(id=>id+":unresolved contradiction")};}
