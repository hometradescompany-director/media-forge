import assert from "node:assert/strict";
import test from "node:test";

import type { RealityEvent } from "../src/contracts.js";
import { RealityGraph } from "../src/reality-graph.js";
import {
  evaluateRealityProposal,
  type ConsequenceRule,
} from "../src/runtime/evaluation.js";

const baseEvent: RealityEvent = {
  id: "event:world",
  worldId: "world:demo",
  occurredAt: "2026-09-20T00:00:00Z",
  recordedAt: "2026-09-20T00:00:00Z",
  provenance: { sourceType: "human", sourceId: "test" },
  mutation: {
    type: "upsert_node",
    node: {
      id: "world:demo",
      kind: "world",
      name: "Demo",
      status: "canonical",
      attributes: {},
      version: 1,
    },
  },
};

test("rules evaluate one hop against the same explicit proposal", () => {
  const graph = new RealityGraph();
  graph.append(baseEvent);

  const proposal: RealityEvent = {
    ...baseEvent,
    id: "event:proposal",
    mutation: {
      type: "upsert_node",
      node: {
        id: "scene:1",
        kind: "scene",
        name: "Changed scene",
        status: "candidate",
        attributes: {},
        version: 1,
      },
    },
  };

  const rule: ConsequenceRule = {
    id: "rule:location",
    derive: () => [{
      id: "derive:1",
      rationale: "Scene implies a location candidate",
      mutation: {
        type: "upsert_node",
        node: {
          id: "location:1",
          kind: "location",
          name: "Location",
          status: "candidate",
          attributes: {},
          version: 1,
        },
      },
    }],
  };

  const result = evaluateRealityProposal(graph, proposal, [rule]);

  assert.equal(result.derived.length, 1);
  assert.deepEqual(result.conflicts, []);
});

test("derived logic cannot overwrite the explicit proposal target", () => {
  const graph = new RealityGraph();
  graph.append(baseEvent);

  const proposal: RealityEvent = {
    ...baseEvent,
    id: "event:proposal",
    mutation: {
      type: "upsert_node",
      node: {
        id: "scene:1",
        kind: "scene",
        name: "Explicit",
        status: "candidate",
        attributes: {},
        version: 1,
      },
    },
  };

  const rule: ConsequenceRule = {
    id: "rule:bad",
    derive: () => [{
      id: "derive:1",
      rationale: "Would overwrite explicit intent",
      mutation: {
        type: "upsert_node",
        node: {
          id: "scene:1",
          kind: "scene",
          name: "Derived",
          status: "candidate",
          attributes: {},
          version: 2,
        },
      },
    }],
  };

  const result = evaluateRealityProposal(graph, proposal, [rule]);
  assert.equal(result.conflicts.length, 1);
});
