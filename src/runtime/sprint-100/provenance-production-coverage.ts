import{RealityGraph}from"../../reality-graph.js";
export interface ProvenanceProductionCoverageProjection{feature:"provenance-production-coverage";totalEvents:number;matched:number;subjectIds:readonly string[];missingActorIds:readonly string[];}
export function projectProvenanceProductionCoverage(graph:RealityGraph):ProvenanceProductionCoverageProjection{
 const events=graph.events().filter(e=>e.provenance.sourceType==="production");
 const subjectIds=events.map(e=>e.id).sort();
 const missingActorIds=events.filter(e=>!e.provenance.actorId).map(e=>e.id).sort();
 return{feature:"provenance-production-coverage",totalEvents:graph.events().length,matched:events.length,subjectIds,missingActorIds};
}