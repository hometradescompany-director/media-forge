import { RealityGraph } from "../../reality-graph.js";
import type { RealityBranch } from "../branches.js";
function targetOf(event: ReturnType<RealityGraph["events"]>[number]): string {
  switch (event.mutation.type) {
    case "upsert_node": return "node:" + event.mutation.node.id;
    case "upsert_edge": return "edge:" + event.mutation.edge.id;
    case "supersede_node": return "node:" + event.mutation.nodeId;
    case "supersede_edge": return "edge:" + event.mutation.edgeId;
  }
}
export interface BranchOverlapReportProjection{feature:"branch-overlap-report";branchId:string;parentEventCount:number;branchEventCount:number;overlappingEventIds:readonly string[];overlappingTargets:readonly string[];findings:readonly string[];}
export function projectBranchOverlapReport(parent:RealityGraph,branch:RealityBranch):BranchOverlapReportProjection{
 const parentEvents=parent.events(),parentIds=new Set(parentEvents.map(e=>e.id)),parentTargets=new Set(parentEvents.map(targetOf));
 const overlappingEventIds=branch.events.map(e=>e.id).filter(id=>parentIds.has(id)).sort();
 const overlappingTargets=branch.events.map(targetOf).filter(t=>parentTargets.has(t)).filter((t,i,a)=>a.indexOf(t)===i).sort();
 const findings:string[]=[];if(overlappingEventIds.length)findings.push("branch reuses parent event IDs");if(overlappingTargets.length)findings.push("branch mutates parent-history targets");
 return{feature:"branch-overlap-report",branchId:branch.branchId,parentEventCount:parentEvents.length,branchEventCount:branch.events.length,overlappingEventIds,overlappingTargets,findings};
}