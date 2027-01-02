import{RealityGraph}from"../../reality-graph.js";
export interface ProvenanceCaptureCoverageProjection{feature:"provenance-capture-coverage";totalEvents:number;matched:number;subjectIds:readonly string[];missingActorIds:readonly string[];}
export function projectProvenanceCaptureCoverage(graph:RealityGraph):ProvenanceCaptureCoverageProjection{
 const events=graph.events().filter(e=>e.provenance.sourceType==="capture");
 const subjectIds=events.map(e=>e.id).sort();
 const missingActorIds=events.filter(e=>!e.provenance.actorId).map(e=>e.id).sort();
 return{feature:"provenance-capture-coverage",totalEvents:graph.events().length,matched:events.length,subjectIds,missingActorIds};
}