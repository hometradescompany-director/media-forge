import { canUseConsent, type ConsentScope, type PerformerConsent } from "../../production/consent.js";
export interface ConsentGapReportRequirement{performerId:string;scopes:readonly ConsentScope[];}
export interface ConsentGapReportProjection{feature:"consent-gap-report";missing:readonly string[];usable:readonly string[];findings:readonly string[];}
export function projectConsentGapReport(records:readonly PerformerConsent[],requirements:readonly ConsentGapReportRequirement[],at:string):ConsentGapReportProjection{
 if(Number.isNaN(Date.parse(at)))throw new Error("consent gap report requires valid evaluation time");
 const missing:string[]=[],usable:string[]=[],findings:string[]=[];
 for(const req of requirements){for(const scope of req.scopes){const key=req.performerId+":"+scope;const matches=records.filter(r=>r.performerId===req.performerId&&r.scope===scope);const valid=matches.find(r=>{try{return canUseConsent(r,at);}catch{return false;}});if(valid)usable.push(key);else{missing.push(key);findings.push(key+":missing valid consent");}}}
 return{feature:"consent-gap-report",missing:missing.sort(),usable:usable.sort(),findings:findings.sort()};
}