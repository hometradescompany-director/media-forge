import assert from "node:assert/strict";
import test from "node:test";

import { createXianxiaAgencySession } from "../src/genres/xianxia/agency.js";
import {
  buildXianxiaRenderDependencyGraph,
  buildXianxiaRenderFacetIndex,
  buildXianxiaRenderFacets,
} from "../src/genres/xianxia/render-facets.js";
import { buildXianxiaRenderPack } from "../src/genres/xianxia/render-pack.js";

test("Xianxia render depth lattice emits exactly 100 distinct facets", () => {
  const session = createXianxiaAgencySession();
  const pack = buildXianxiaRenderPack(session);
  const facets = buildXianxiaRenderFacets(pack);

  assert.equal(facets.length, 100);
  assert.equal(new Set(facets.map(facet => facet.facetId)).size, 100);
  assert.ok(facets.every(facet => facet.worldId === session.worldId));
  assert.ok(
    facets.every(facet => facet.sourceEventIds.length === session.graph.events().length)
  );
});

test("facet index and dependency graph cover the whole depth lattice", () => {
  const session = createXianxiaAgencySession();
  const pack = buildXianxiaRenderPack(session);
  const facets = buildXianxiaRenderFacets(pack);
  const index = buildXianxiaRenderFacetIndex(facets);
  const graph = buildXianxiaRenderDependencyGraph(facets);

  assert.equal(index.facetCount, 100);
  assert.equal(index.facets.length, 100);
  assert.equal(graph.nodes.length, 100);
  assert.ok(graph.edges.length >= 100);
  assert.ok(
    index.facets.some(facet =>
      facet.path === "facets/scene-jade-bell-opening/accessibility.json"
    )
  );
});

test("depth facets preserve source-version invalidation", () => {
  const session = createXianxiaAgencySession();
  const pack = buildXianxiaRenderPack(session);
  const facets = buildXianxiaRenderFacets(pack);
  const lin = facets.find(
    facet =>
      facet.subjectId === session.ids.protagonistId &&
      facet.role === "continuity"
  );
  const source = session.graph.node(session.ids.protagonistId);

  assert.ok(lin);
  assert.ok(source);
  assert.equal(lin.subjectVersion, source.version);
  assert.equal(lin.invalidation.subjectVersion, source.version);
  assert.equal(lin.eventCount, session.graph.events().length);
});
