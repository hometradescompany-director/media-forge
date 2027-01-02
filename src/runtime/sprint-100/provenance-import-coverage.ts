import{RealityGraph}from"../../reality-graph.js";
export interface ProvenanceImportCoverageProjection{feature:"provenance-import-coverage";totalEvents:number;matched:number;subjectIds:readonly string[];missingActorIds:readonly string[];}
export function projectProvenanceImportCoverage(graph:RealityGraph):ProvenanceImportCoverageProjection{
 const events=graph.events().filter(e=>e.provenance.sourceType==="import");
 const subjectIds=events.map(e=>e.id).sort();
 const missingActorIds=events.filter(e=>!e.provenance.actorId).map(e=>e.id).sort();
 return{feature:"provenance-import-coverage",totalEvents:graph.events().length,matched:events.length,subjectIds,missingActorIds};
}