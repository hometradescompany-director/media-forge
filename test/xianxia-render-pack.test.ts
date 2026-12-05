import assert from "node:assert/strict";
import test from "node:test";

import { createXianxiaAgencySession } from "../src/genres/xianxia/agency.js";
import {
  XIANXIA_RENDER_PACK_CONTRACT,
  buildXianxiaRenderPack,
} from "../src/genres/xianxia/render-pack.js";

test("Xianxia render pack is derived from canonical Reality Graph state", () => {
  const session = createXianxiaAgencySession();
  const pack = buildXianxiaRenderPack(session);

  assert.equal(pack.contract, XIANXIA_RENDER_PACK_CONTRACT);
  assert.equal(pack.standing, "derived_projection");
  assert.equal(pack.worldId, session.worldId);
  assert.equal(pack.eventCount, session.graph.events().length);
  assert.equal(pack.renderPolicy.canonSource, "RealityGraph");
  assert.equal(pack.renderPolicy.rendererMayMutateCanon, false);
  assert.equal(pack.entities.length, 4);
  assert.deepEqual(
    new Set(pack.entities.map(entity => entity.id)),
    new Set([
      session.ids.protagonistId,
      session.ids.rivalId,
      session.ids.sectId,
      session.ids.locationId,
    ])
  );
  assert.equal(pack.scene.interaction.playerActorId, session.ids.protagonistId);
  assert.equal(pack.scene.interaction.canonicalCommitRequired, true);
});

test("render entity state mirrors source node version and attributes", () => {
  const session = createXianxiaAgencySession();
  const pack = buildXianxiaRenderPack(session);
  const rendered = pack.entities.find(
    entity => entity.id === session.ids.protagonistId
  );
  const source = session.graph.node(session.ids.protagonistId);

  assert.ok(rendered);
  assert.ok(source);
  assert.equal(rendered.sourceVersion, source.version);
  assert.deepEqual(rendered.state, source.attributes);
});
