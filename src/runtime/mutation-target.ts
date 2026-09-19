import type { RealityMutation } from "../contracts.js";

export function mutationTargetKey(mutation: RealityMutation): string {
  switch (mutation.type) {
    case "upsert_node":
      return "node:" + mutation.node.id;
    case "upsert_edge":
      return "edge:" + mutation.edge.id;
    case "supersede_node":
      return "node:" + mutation.nodeId;
    case "supersede_edge":
      return "edge:" + mutation.edgeId;
  }
}
