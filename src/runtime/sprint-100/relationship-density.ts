import { RealityGraph } from "../../reality-graph.js";
export interface RelationshipDensityProjection {
  feature: "relationship-density";
  metrics: Readonly<Record<string,number|boolean|string>>;
  subjects?: readonly string[];
  findings: readonly string[];
}
export function projectRelationshipDensity(graph:RealityGraph):RelationshipDensityProjection{const snap=graph.snapshot();const n=snap.nodes.length;const possible=n>1?n*(n-1):0;const density=possible===0?0:snap.edges.length/possible;return{feature:"relationship-density",metrics:{nodes:n,edges:snap.edges.length,possibleDirectedPairs:possible,density},findings:density>1?["edge count exceeds simple directed-pair space"]:[]};}
