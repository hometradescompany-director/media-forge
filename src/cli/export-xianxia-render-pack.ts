import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import { createXianxiaAgencySession } from "../genres/xianxia/agency.js";
import {
  buildXianxiaRenderPack,
  serializeXianxiaRenderPack,
} from "../genres/xianxia/render-pack.js";

const outputDir = resolve(process.argv[2] ?? "render/xianxia-agency");
const session = createXianxiaAgencySession();
const pack = buildXianxiaRenderPack(session);

await mkdir(resolve(outputDir, "entities"), { recursive: true });

const writes: Array<[string, unknown]> = [
  ["pack.json", pack],
  ["world.json", pack.world],
  ["scene-jade-bell-opening.json", pack.scene],
  ["manifest.json", {
    contract: pack.contract,
    standing: pack.standing,
    worldId: pack.worldId,
    eventCount: pack.eventCount,
    sourceEventIds: pack.sourceEventIds,
    renderPolicy: pack.renderPolicy,
    files: {
      pack: "pack.json",
      world: "world.json",
      scene: "scene-jade-bell-opening.json",
      entities: pack.entities.map(entity =>
        "entities/" + entity.id.replaceAll(":", "-") + ".json"
      ),
    },
  }],
];

for (const entity of pack.entities) {
  writes.push([
    "entities/" + entity.id.replaceAll(":", "-") + ".json",
    entity,
  ]);
}

for (const [relativePath, value] of writes) {
  const body =
    relativePath === "pack.json"
      ? serializeXianxiaRenderPack(pack)
      : JSON.stringify(value, null, 2) + "\n";
  await writeFile(resolve(outputDir, relativePath), body, "utf8");
}

process.stdout.write(
  "Wrote " + writes.length + " derived Xianxia render JSON files to " + outputDir + "\n"
);
