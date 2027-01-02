import { assessExportReadiness, type ExportReadinessInput } from "../../production/export-readiness.js";
export interface ExportReadinessExplainerProjection{feature:"export-readiness-explainer";ready:boolean;blockers:readonly string[];explanation:readonly string[];}
export function projectExportReadinessExplainer(input:ExportReadinessInput):ExportReadinessExplainerProjection{
 const result=assessExportReadiness(input);
 const explanation:string[]=[];
 if(input.unresolvedContinuityFindings>0)explanation.push("continuity:"+input.unresolvedContinuityFindings);
 if(input.missingConsentScopes>0)explanation.push("consent:"+input.missingConsentScopes);
 if(input.unreviewedAssets>0)explanation.push("review:"+input.unreviewedAssets);
 if(input.missingSourceLineage>0)explanation.push("lineage:"+input.missingSourceLineage);
 if(result.ready)explanation.push("ready:no blockers");
 return{feature:"export-readiness-explainer",ready:result.ready,blockers:[...result.blockers],explanation};
}