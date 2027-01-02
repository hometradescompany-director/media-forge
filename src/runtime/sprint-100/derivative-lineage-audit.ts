import { validateDerivative, type DerivativeRecord } from "../../production/derivatives.js";
export interface DerivativeLineageAuditProjection{feature:"derivative-lineage-audit";validAssetIds:readonly string[];invalidAssetIds:readonly string[];orphanParentIds:readonly string[];cycles:readonly string[];findings:readonly string[];}
export function projectDerivativeLineageAudit(records:readonly DerivativeRecord[],knownAssetIds:readonly string[]=[]):DerivativeLineageAuditProjection{
 const known=new Set(knownAssetIds);for(const r of records)known.add(r.assetId);
 const valid:string[]=[],invalid:string[]=[],orphans:string[]=[],cycles:string[]=[],findings:string[]=[];
 const parents=new Map(records.map(r=>[r.assetId,[...r.parentAssetIds]] as const));
 function reaches(start:string,target:string,seen=new Set<string>()):boolean{if(start===target)return true;if(seen.has(start))return false;seen.add(start);for(const p of parents.get(start)??[]){if(reaches(p,target,seen))return true;}return false;}
 for(const r of records){try{validateDerivative(r);valid.push(r.assetId);}catch(e){invalid.push(r.assetId);findings.push(r.assetId+":"+(e instanceof Error?e.message:"invalid derivative"));}
 for(const p of r.parentAssetIds)if(!known.has(p)){orphans.push(r.assetId+"->"+p);findings.push(r.assetId+":unknown parent "+p);}
 for(const p of r.parentAssetIds)if(reaches(p,r.assetId)){cycles.push(r.assetId+"<->"+p);findings.push(r.assetId+":lineage cycle");}}
 return{feature:"derivative-lineage-audit",validAssetIds:[...new Set(valid)].sort(),invalidAssetIds:[...new Set(invalid)].sort(),orphanParentIds:[...new Set(orphans)].sort(),cycles:[...new Set(cycles)].sort(),findings:[...new Set(findings)].sort()};
}