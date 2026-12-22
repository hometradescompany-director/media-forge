import{RealityGraph}from"../../reality-graph.js";
export interface ConnectedComponentsComponent{id:string;nodeIds:readonly string[];edgeIds:readonly string[];}
export interface ConnectedComponentsProjection{feature:"connected-components";components:readonly ConnectedComponentsComponent[];isolatedNodeIds:readonly string[];totalNodes:number;totalEdges:number;}
export function projectConnectedComponents(graph:RealityGraph):ConnectedComponentsProjection{
 const snap=graph.snapshot();const adjacency=new Map<string,Set<string>>();for(const n of snap.nodes)adjacency.set(n.id,new Set());
 for(const e of snap.edges){adjacency.get(e.from)?.add(e.to);adjacency.get(e.to)?.add(e.from);}
 const seen=new Set<string>();const components:ConnectedComponentsComponent[]=[];
 for(const n of [...snap.nodes].sort((a,b)=>a.id.localeCompare(b.id))){if(seen.has(n.id))continue;const q=[n.id];seen.add(n.id);const ids:string[]=[];
  while(q.length){const cur=q.shift();if(!cur)break;ids.push(cur);for(const next of [...(adjacency.get(cur)??[])].sort()){if(!seen.has(next)){seen.add(next);q.push(next);}}}
  const set=new Set(ids);const edgeIds=snap.edges.filter(e=>set.has(e.from)&&set.has(e.to)).map(e=>e.id).sort();components.push({id:"component:"+String(components.length+1),nodeIds:ids.sort(),edgeIds});
 }
 const isolatedNodeIds=components.filter(c=>c.nodeIds.length===1&&c.edgeIds.length===0).flatMap(c=>c.nodeIds).sort();
 return{feature:"connected-components",components,totalNodes:snap.nodes.length,totalEdges:snap.edges.length,isolatedNodeIds};
}