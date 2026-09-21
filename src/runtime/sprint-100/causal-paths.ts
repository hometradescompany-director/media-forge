import{RealityGraph}from"../../reality-graph.js";
export interface CausalPathsPath{from:string;to:string;depth:number;via:readonly string[];}
export interface CausalPathsProjection{feature:"causal-paths";paths:readonly CausalPathsPath[];boundedDepth:number;edgeKind:"causes";}
export function projectCausalPaths(graph:RealityGraph,maxDepth=6):CausalPathsProjection{
 if(!Number.isInteger(maxDepth)||maxDepth<1||maxDepth>32)throw new Error("maxDepth must be an integer between 1 and 32");
 const edges=graph.snapshot().edges.filter(e=>e.kind==="causes"&&e.status!=="superseded");const adj=new Map<string,Array<{to:string;edgeId:string}>>();
 for(const e of edges){const list=adj.get(e.from)??[];list.push({to:e.to,edgeId:e.id});adj.set(e.from,list);}
 const paths:CausalPathsPath[]=[];
 for(const start of [...adj.keys()].sort()){const q=[{id:start,depth:0,via:[] as string[]}];const best=new Map<string,number>([[start,0]]);
  while(q.length){const cur=q.shift();if(!cur||cur.depth>=maxDepth)continue;for(const hop of [...(adj.get(cur.id)??[])].sort((a,b)=>a.to.localeCompare(b.to)||a.edgeId.localeCompare(b.edgeId))){const d=cur.depth+1;const prior=best.get(hop.to);if(prior!==undefined&&prior<=d)continue;best.set(hop.to,d);const via=[...cur.via,hop.edgeId];paths.push({from:start,to:hop.to,depth:d,via});q.push({id:hop.to,depth:d,via});}}
 }
 return{feature:"causal-paths",paths:paths.sort((a,b)=>a.from.localeCompare(b.from)||a.to.localeCompare(b.to)||a.depth-b.depth),boundedDepth:maxDepth,edgeKind:"causes"};
}