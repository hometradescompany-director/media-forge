import{createHash}from"node:crypto";import{RealityGraph}from"../../reality-graph.js";import type{RealityBranch}from"../branches.js";import{isBranchStale}from"../branches.js";
export interface BranchFrontierDigestProjection{feature:"branch-frontier-digest";branchId:string;baseEventCount:number;branchEventCount:number;stale:boolean;subjects:readonly string[];findings:readonly string[];}
export function projectBranchFrontierDigest(parent:RealityGraph,branch:RealityBranch):BranchFrontierDigestProjection{
 const stale=isBranchStale(parent,branch);const subjects:string[]=[];const findings:string[]=[];
 subjects.push(createHash("sha256").update(JSON.stringify(branch.baseEventIds)).digest("hex"));subjects.push(...branch.events.map(e=>e.id).sort());
 return{feature:"branch-frontier-digest",branchId:branch.branchId,baseEventCount:branch.baseEventCount,branchEventCount:branch.events.length,stale,subjects,findings};
}