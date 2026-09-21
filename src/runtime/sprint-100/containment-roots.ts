import{RealityGraph}from"../../reality-graph.js";
export interface ContainmentRootsProjection{feature:"containment-roots";rootIds:readonly string[];multiParentNodeIds:readonly string[];orphanContainedIds:readonly string[];}
export function projectContainmentRoots(graph:RealityGraph):ContainmentRootsProjection{
 const snap=graph.snapshot();const nodes=new Set(snap.nodes.map(n=>n.id));const edges=snap.edges.filter(e=>e.kind==="contains"&&e.status!=="superseded");
 const parentCounts=new Map<string,number>();for(const e of edges)parentCounts.set(e.to,(parentCounts.get(e.to)??0)+1);
 const rootIds=snap.nodes.filter(n=>(parentCounts.get(n.id)??0)===0).map(n=>n.id).sort();
 const multiParentNodeIds=[...parentCounts].filter(([,c])=>c>1).map(([id])=>id).sort();
 const orphanContainedIds=edges.filter(e=>!nodes.has(e.from)||!nodes.has(e.to)).flatMap(e=>[e.from,e.to]).filter((id,ix,a)=>a.indexOf(id)===ix).sort();
 return{feature:"containment-roots",rootIds,multiParentNodeIds,orphanContainedIds};
}