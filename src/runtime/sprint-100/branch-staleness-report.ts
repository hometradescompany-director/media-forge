import{createHash}from"node:crypto";import{RealityGraph}from"../../reality-graph.js";import type{RealityBranch}from"../branches.js";import{isBranchStale}from"../branches.js";
export interface BranchStalenessReportProjection{feature:"branch-staleness-report";branchId:string;baseEventCount:number;branchEventCount:number;stale:boolean;subjects:readonly string[];findings:readonly string[];}
export function projectBranchStalenessReport(parent:RealityGraph,branch:RealityBranch):BranchStalenessReportProjection{
 const stale=isBranchStale(parent,branch);const subjects:string[]=[];const findings:string[]=[];
 subjects.push(branch.branchId);findings.push(stale?"parent advanced beyond branch frontier":"branch frontier current");
 return{feature:"branch-staleness-report",branchId:branch.branchId,baseEventCount:branch.baseEventCount,branchEventCount:branch.events.length,stale,subjects,findings};
}