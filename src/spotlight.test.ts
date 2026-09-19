import assert from "node:assert/strict";
import test from "node:test";

import type { WorldState } from "./contracts.js";
import { projectSpotlight } from "./world-weaver/spotlight.js";

function world(): WorldState {
  return {
    worldId: "world:community",
    revision: 42,
    entities: {
      jeff: { id: "jeff", worldId: "world:community", kind: "character", name: "Jeff", attributes: {} },
      britta: { id: "britta", worldId: "world:community", kind: "character", name: "Britta", attributes: {} },
      abed: { id: "abed", worldId: "world:community", kind: "character", name: "Abed", attributes: {} },
      troy: { id: "troy", worldId: "world:community", kind: "character", name: "Troy", attributes: {} },
      annie: { id: "annie", worldId: "world:community", kind: "character", name: "Annie", attributes: {} },
      shirley: { id: "shirley", worldId: "world:community", kind: "character", name: "Shirley", attributes: {} },
      pierce: { id: "pierce", worldId: "world:community", kind: "character", name: "Pierce", attributes: {} },
      todd: { id: "todd", worldId: "world:community", kind: "character", name: "Todd", attributes: { alive: true } },
      garrett: { id: "garrett", worldId: "world:community", kind: "character", name: "Garrett", attributes: {} },
    },
    relationships: {
      "r:jeff-britta": { id: "r:jeff-britta", worldId: "world:community", fromEntityId: "jeff", toEntityId: "britta", type: "study_group", attributes: {} },
      "r:jeff-abed": { id: "r:jeff-abed", worldId: "world:community", fromEntityId: "jeff", toEntityId: "abed", type: "study_group", attributes: {} },
      "r:jeff-troy": { id: "r:jeff-troy", worldId: "world:community", fromEntityId: "jeff", toEntityId: "troy", type: "study_group", attributes: {} },
      "r:jeff-annie": { id: "r:jeff-annie", worldId: "world:community", fromEntityId: "jeff", toEntityId: "annie", type: "study_group", attributes: {} },
      "r:jeff-shirley": { id: "r:jeff-shirley", worldId: "world:community", fromEntityId: "jeff", toEntityId: "shirley", type: "study_group", attributes: {} },
      "r:jeff-pierce": { id: "r:jeff-pierce", worldId: "world:community", fromEntityId: "jeff", toEntityId: "pierce", type: "study_group", attributes: {} },
      "r:todd-jeff": { id: "r:todd-jeff", worldId: "world:community", fromEntityId: "todd", toEntityId: "jeff", type: "classmate", attributes: {} },
      "r:garrett-abed": { id: "r:garrett-abed", worldId: "world:community", fromEntityId: "garrett", toEntityId: "abed", type: "classmate", attributes: {} },
    },
  };
}

test("finite spotlight does not erase offscreen people", () => {
  const state = world();
  const projection = projectSpotlight(state, {
    maxVisibleEntities: 7,
    anchorEntityIds: ["jeff"],
  });

  assert.equal(projection.visibleEntityIds.length, 7);
  assert.equal(projection.hiddenEntityCount, 2);
  assert.equal(state.entities.todd.attributes.alive, true);
  assert.equal(Object.keys(state.entities).length, 9);
  assert.equal(state.revision, 42);
});

test("refocusing changes the view, not canon", () => {
  const state = world();

  const studyRoom = projectSpotlight(state, {
    maxVisibleEntities: 7,
    anchorEntityIds: ["jeff"],
  });
  const toddEpisode = projectSpotlight(state, {
    maxVisibleEntities: 3,
    anchorEntityIds: ["todd"],
    requiredEntityIds: ["jeff"],
  });

  assert.ok(studyRoom.offscreenEntityIds.includes("todd"));
  assert.ok(toddEpisode.visibleEntityIds.includes("todd"));
  assert.equal(studyRoom.worldRevision, toddEpisode.worldRevision);
  assert.equal(state.revision, 42);
});

test("required cast cannot silently exceed the production budget", () => {
  const state = world();

  assert.throws(
    () =>
      projectSpotlight(state, {
        maxVisibleEntities: 2,
        anchorEntityIds: ["jeff"],
        requiredEntityIds: ["todd", "abed"],
      }),
    /requires 3 entities but capacity is 2/
  );
});
