import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

import { createXianxiaAgencySession } from "../genres/xianxia/agency.js";
import {
  buildXianxiaRenderDependencyGraph,
  buildXianxiaRenderFacetIndex,
  buildXianxiaRenderFacets,
} from "../genres/xianxia/render-facets.js";
import {
  buildXianxiaRenderPack,
  serializeXianxiaRenderPack,
} from "../genres/xianxia/render-pack.js";

const outputDir = resolve(process.argv[2] ?? "render/xianxia-agency");
const session = createXianxiaAgencySession();
const pack = buildXianxiaRenderPack(session);
const facets = buildXianxiaRenderFacets(pack);
const facetIndex = buildXianxiaRenderFacetIndex(facets);
const dependencyGraph = buildXianxiaRenderDependencyGraph(facets);

const writes: Array<[string, unknown]> = [
  ["pack.json", pack],
  ["world.json", pack.world],
  ["scene-jade-bell-opening.json", pack.scene],
  ["facet-index.json", facetIndex],
  ["facet-dependency-graph.json", dependencyGraph],
];

for (const entity of pack.entities) {
  writes.push([
    "entities/" + entity.id.replaceAll(":", "-") + ".json",
    entity,
  ]);
}

for (const facet of facets) {
  writes.push([
    "facets/" +
      facet.subjectId.replaceAll(":", "-") +
      "/" +
      facet.role +
      ".json",
    facet,
  ]);
}

writes.push([
  "manifest.json",
  {
    contract: pack.contract,
    standing: pack.standing,
    worldId: pack.worldId,
    eventCount: pack.eventCount,
    sourceEventIds: pack.sourceEventIds,
    renderPolicy: pack.renderPolicy,
    counts: {
      entities: pack.entities.length,
      facets: facets.length,
      totalJsonFiles: writes.length + 1,
    },
    files: {
      pack: "pack.json",
      world: "world.json",
      scene: "scene-jade-bell-opening.json",
      facetIndex: "facet-index.json",
      facetDependencyGraph: "facet-dependency-graph.json",
      entities: pack.entities.map(entity =>
        "entities/" + entity.id.replaceAll(":", "-") + ".json"
      ),
      facets: facetIndex.facets.map(facet => facet.path),
    },
  },
]);

for (const [relativePath, value] of writes) {
  const destination = resolve(outputDir, relativePath);
  await mkdir(dirname(destination), { recursive: true });
  const body =
    relativePath === "pack.json"
      ? serializeXianxiaRenderPack(pack)
      : JSON.stringify(value, null, 2) + "\n";
  await writeFile(destination, body, "utf8");
}

process.stdout.write(
  "Wrote " +
    writes.length +
    " derived Xianxia render JSON files, including " +
    facets.length +
    " depth facets, to " +
    outputDir +
    "\n"
);
