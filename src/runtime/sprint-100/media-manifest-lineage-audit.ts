import type { MediaManifest } from "../../media/manifest.js";
export interface MediaManifestLineageAuditProjection{feature:"media-manifest-lineage-audit";artifactId:string;sourceEventIds:readonly string[];parentArtifactIds:readonly string[];transformationOutputs:readonly string[];findings:readonly string[];}
export function projectMediaManifestLineageAudit(manifest:MediaManifest):MediaManifestLineageAuditProjection{
 const findings:string[]=[];
 const sourceEventIds=[...manifest.sourceEventIds].sort();
 const parentArtifactIds=manifest.parents.map(p=>p.artifactId).sort();
 const transformationOutputs=manifest.transformations.map(t=>t.outputAssetId).sort();
 if(sourceEventIds.length===0)findings.push("manifest has no source events");
 if(manifest.transformations.some(t=>t.inputAssetIds.length===0))findings.push("transformation missing input lineage");
 if(manifest.transformations.some(t=>!t.sourceRecordId.trim()))findings.push("transformation missing source record");
 if(manifest.rights.standing==="unknown")findings.push("rights standing unknown");
 if(manifest.generation.state==="known"&&!manifest.generation.value.executed)findings.push("generation identity recorded as not executed");
 return{feature:"media-manifest-lineage-audit",artifactId:manifest.artifact.artifactId,sourceEventIds,parentArtifactIds,transformationOutputs,findings:findings.sort()};
}