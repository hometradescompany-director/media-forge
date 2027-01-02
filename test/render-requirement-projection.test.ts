import assert from "node:assert/strict";
import test from "node:test";

import type { RealityEvent, ShotTarget } from "../src/contracts.js";
import { RealityGraph } from "../src/reality-graph.js";
import {
  FORGE_RENDER_REQUIREMENT_PROJECTION,
  projectRenderRequirement,
} from "../src/adapters/render-requirement-projection.js";

function addNode(
  graph: RealityGraph,
  eventId: string,
  node: RealityEvent["mutation"] extends never ? never : {
    id: string;
    kind: "scene" | "character";
    name: string;
    status: "canonical";
    attributes: Record<string, unknown>;
    version: number;
  }
): void {
  graph.append({
    id: eventId,
    worldId: "world:x",
    occurredAt: "2026-09-22T05:00:00Z",
    recordedAt: "2026-09-22T05:00:01Z",
    provenance: { sourceType: "system", sourceId: "fixture" },
    mutation: { type: "upsert_node", node },
  });
}

test("projects a render requirement from existing Reality Graph lineage without mutating canon", () => {
  const graph = new RealityGraph();
  addNode(graph, "event:scene", {
    id: "scene:1",
    kind: "scene",
    name: "Moon courtyard",
    status: "canonical",
    attributes: {},
    version: 1,
  });
  addNode(graph, "event:hero", {
    id: "character:hero",
    kind: "character",
    name: "Hero",
    status: "canonical",
    attributes: {},
    version: 1,
  });

  const before = graph.snapshot().eventCount;
  const shot: ShotTarget = {
    id: "shot:1",
    sceneId: "scene:1",
    description: "Hero beneath the moon",
    requiredNodeIds: ["character:hero"],
  };

  const projection = projectRenderRequirement({
    graph,
    worldId: "world:x",
    shot,
    requirementId: "render:shot:1",
    capabilityIds: ["image.generate"],
    outputKind: "image",
    sourceEventIds: ["event:scene", "event:hero"],
  });

  assert.equal(projection.contract, FORGE_RENDER_REQUIREMENT_PROJECTION);
  assert.equal(projection.standing, "derived_projection");
  assert.equal(projection.grantsAuthority, false);
  assert.equal(projection.requirement.requirementId, "render:shot:1");
  assert.deepEqual(projection.requiredNodeIds, ["character:hero"]);
  assert.equal(graph.snapshot().eventCount, before);
});

test("fails closed when a required reality node is absent", () => {
  const graph = new RealityGraph();
  addNode(graph, "event:scene", {
    id: "scene:1",
    kind: "scene",
    name: "Moon courtyard",
    status: "canonical",
    attributes: {},
    version: 1,
  });

  assert.throws(
    () =>
      projectRenderRequirement({
        graph,
        worldId: "world:x",
        shot: {
          id: "shot:1",
          sceneId: "scene:1",
          description: "Missing hero",
          requiredNodeIds: ["character:absent"],
        },
        requirementId: "render:shot:1",
        capabilityIds: ["image.generate"],
        outputKind: "image",
        sourceEventIds: ["event:scene"],
      }),
    /absent required node/
  );
});
