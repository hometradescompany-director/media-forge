import {
  type RealityEdge,
  type RealityEvent,
  type RealityNode,
} from "./contracts.js";

export class RealityGraph {
  readonly #events: RealityEvent[] = [];
  readonly #nodes = new Map<string, RealityNode>();
  readonly #edges = new Map<string, RealityEdge>();

  append(event: RealityEvent): void {
    if (this.#events.some(existing => existing.id === event.id)) {
      throw new Error(`Duplicate reality event: ${event.id}`);
    }

    const mutation = event.mutation;

    switch (mutation.type) {
      case "upsert_node": {
        const current = this.#nodes.get(mutation.node.id);
        if (current && mutation.node.version <= current.version) {
          throw new Error(
            `Node ${mutation.node.id} version must increase from ${current.version}`
          );
        }
        this.#nodes.set(mutation.node.id, structuredClone(mutation.node));
        break;
      }

      case "upsert_edge": {
        if (!this.#nodes.has(mutation.edge.from) || !this.#nodes.has(mutation.edge.to)) {
          throw new Error(
            `Edge ${mutation.edge.id} references a node that is not present in the projection`
          );
        }
        this.#edges.set(mutation.edge.id, structuredClone(mutation.edge));
        break;
      }

      case "supersede_node": {
        const current = this.#nodes.get(mutation.nodeId);
        const replacement = this.#nodes.get(mutation.byNodeId);
        if (!current || !replacement) {
          throw new Error("Supersession requires both node versions to exist");
        }
        this.#nodes.set(mutation.nodeId, { ...current, status: "superseded" });
        break;
      }

      case "supersede_edge": {
        const current = this.#edges.get(mutation.edgeId);
        const replacement = this.#edges.get(mutation.byEdgeId);
        if (!current || !replacement) {
          throw new Error("Supersession requires both edges to exist");
        }
        this.#edges.set(mutation.edgeId, { ...current, status: "superseded" });
        break;
      }
      default:
        throw new Error("Unsupported reality mutation");
    }

    this.#events.push(structuredClone(event));
  }

  node(id: string): RealityNode | undefined {
    const node = this.#nodes.get(id);
    return node ? structuredClone(node) : undefined;
  }

  edge(id: string): RealityEdge | undefined {
    const edge = this.#edges.get(id);
    return edge ? structuredClone(edge) : undefined;
  }

  events(): readonly RealityEvent[] {
    return this.#events.map(event => structuredClone(event));
  }

  snapshot(): { nodes: RealityNode[]; edges: RealityEdge[]; eventCount: number } {
    return {
      nodes: [...this.#nodes.values()].map(node => structuredClone(node)),
      edges: [...this.#edges.values()].map(edge => structuredClone(edge)),
      eventCount: this.#events.length,
    };
  }
}
