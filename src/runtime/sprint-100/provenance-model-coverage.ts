import{RealityGraph}from"../../reality-graph.js";
export interface ProvenanceModelCoverageProjection{feature:"provenance-model-coverage";totalEvents:number;matched:number;subjectIds:readonly string[];missingActorIds:readonly string[];}
export function projectProvenanceModelCoverage(graph:RealityGraph):ProvenanceModelCoverageProjection{
 const events=graph.events().filter(e=>e.provenance.sourceType==="model");
 const subjectIds=events.map(e=>e.id).sort();
 const missingActorIds=events.filter(e=>!e.provenance.actorId).map(e=>e.id).sort();
 return{feature:"provenance-model-coverage",totalEvents:graph.events().length,matched:events.length,subjectIds,missingActorIds};
}