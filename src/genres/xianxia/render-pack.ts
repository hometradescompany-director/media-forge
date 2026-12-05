import type { RealityNode } from "../../contracts.js";
import type { XianxiaAgencySession } from "./agency.js";

export const XIANXIA_RENDER_PACK_CONTRACT = "XianxiaRenderPack/v1" as const;

export interface XianxiaRenderEntity {
  id: string;
  kind: RealityNode["kind"];
  name: string;
  sourceVersion: number;
  state: Readonly<Record<string, unknown>>;
  render: {
    standing: "candidate_art_direction";
    silhouette: string;
    wardrobe: string;
    palette: readonly string[];
    materials: readonly string[];
    motion: string;
    continuityLocks: readonly string[];
  };
}

export interface XianxiaRenderScene {
  id: string;
  title: string;
  locationId: string;
  participantIds: readonly string[];
  camera: {
    framing: string;
    lensLanguage: string;
    movement: string;
  };
  lighting: {
    timeOfDay: string;
    key: string;
    fill: string;
    atmosphere: string;
  };
  environment: {
    architecture: readonly string[];
    dressing: readonly string[];
    ambientMotion: readonly string[];
  };
  interaction: {
    playerActorId: string;
    canonicalCommitRequired: true;
    freeformIntentSupported: true;
    lowConsequencePresentation: true;
  };
}

export interface XianxiaRenderPackV1 {
  contract: typeof XIANXIA_RENDER_PACK_CONTRACT;
  standing: "derived_projection";
  worldId: string;
  eventCount: number;
  sourceEventIds: readonly string[];
  renderPolicy: {
    artDirectionStanding: "candidate_only";
    canonSource: "RealityGraph";
    rendererMayMutateCanon: false;
    unknownActionPolicy: "preserve_and_block";
  };
  world: {
    id: string;
    name: string;
    sourceVersion: number;
    genre: "xianxia";
    tone: readonly string[];
    scale: readonly string[];
  };
  entities: readonly XianxiaRenderEntity[];
  scene: XianxiaRenderScene;
}

function requireNode(
  session: XianxiaAgencySession,
  id: string
): RealityNode {
  const node = session.graph.node(id);
  if (!node) {
    throw new Error("Xianxia render pack requires node: " + id);
  }
  return node;
}

export function buildXianxiaRenderPack(
  session: XianxiaAgencySession
): XianxiaRenderPackV1 {
  const world = requireNode(session, session.worldId);
  const lin = requireNode(session, session.ids.protagonistId);
  const wei = requireNode(session, session.ids.rivalId);
  const sect = requireNode(session, session.ids.sectId);
  const courtyard = requireNode(session, session.ids.locationId);

  const entities: XianxiaRenderEntity[] = [
    {
      id: lin.id,
      kind: lin.kind,
      name: lin.name,
      sourceVersion: lin.version,
      state: structuredClone(lin.attributes),
      render: {
        standing: "candidate_art_direction",
        silhouette: "lean martial cultivator; compact, alert stance",
        wardrobe: "weathered dark training robes with practical wraps and no ceremonial excess",
        palette: ["ink", "charcoal", "muted jade"],
        materials: ["linen", "worn leather", "brushed steel"],
        motion: "economical footwork; stillness before deliberate bursts",
        continuityLocks: [
          "adult presentation",
          "no crown or imperial regalia",
          "practical novice-level equipment",
        ],
      },
    },
    {
      id: wei.id,
      kind: wei.kind,
      name: wei.name,
      sourceVersion: wei.version,
      state: structuredClone(wei.attributes),
      render: {
        standing: "candidate_art_direction",
        silhouette: "broader rival cultivator; squared shoulders and confrontational posture",
        wardrobe: "cleaner Azure Cloud training robes with visible sect trim",
        palette: ["slate blue", "cloud white", "cold silver"],
        materials: ["woven silk blend", "lacquered leather", "steel"],
        motion: "confident forward pressure with visible readiness",
        continuityLocks: [
          "adult presentation",
          "same cultivation tier as protagonist at opening",
          "rival rather than monster silhouette",
        ],
      },
    },
    {
      id: sect.id,
      kind: sect.kind,
      name: sect.name,
      sourceVersion: sect.version,
      state: structuredClone(sect.attributes),
      render: {
        standing: "candidate_art_direction",
        silhouette: "mountain sect geometry; layered roofs and cloud-cut ridgelines",
        wardrobe: "not_applicable",
        palette: ["stone", "mist blue", "aged timber"],
        materials: ["stone", "timber", "bronze"],
        motion: "banners, bells, mist and distant disciples provide slow environmental motion",
        continuityLocks: [
          "grounded martial institution",
          "no futuristic technology in opening scene",
        ],
      },
    },
    {
      id: courtyard.id,
      kind: courtyard.kind,
      name: courtyard.name,
      sourceVersion: courtyard.version,
      state: structuredClone(courtyard.attributes),
      render: {
        standing: "candidate_art_direction",
        silhouette: "open stone courtyard framed by training halls and a suspended jade bell",
        wardrobe: "not_applicable",
        palette: ["weathered stone", "jade green", "warm timber"],
        materials: ["stone", "jade", "wood", "bronze"],
        motion: "robe hems, banners, drifting mist, distant observers",
        continuityLocks: [
          "clear duel space",
          "witnesses may be present without crowding the player",
          "jade bell remains a stable landmark",
        ],
      },
    },
  ];

  return {
    contract: XIANXIA_RENDER_PACK_CONTRACT,
    standing: "derived_projection",
    worldId: session.worldId,
    eventCount: session.graph.events().length,
    sourceEventIds: session.graph.events().map(event => event.id),
    renderPolicy: {
      artDirectionStanding: "candidate_only",
      canonSource: "RealityGraph",
      rendererMayMutateCanon: false,
      unknownActionPolicy: "preserve_and_block",
    },
    world: {
      id: world.id,
      name: world.name,
      sourceVersion: world.version,
      genre: "xianxia",
      tone: [
        "grounded cultivation drama",
        "consequence-aware agency",
        "wonder without arbitrary magic shortcuts",
      ],
      scale: [
        "character",
        "courtyard",
        "sect",
        "region",
        "world",
      ],
    },
    entities,
    scene: {
      id: "scene:jade-bell-opening",
      title: "The Jade Bell Courtyard",
      locationId: courtyard.id,
      participantIds: [lin.id, wei.id],
      camera: {
        framing: "third-person playable wide with readable opponent spacing",
        lensLanguage: "natural perspective, restrained compression",
        movement: "player-led orbit and push-in; avoid forced cinematic cuts during agency",
      },
      lighting: {
        timeOfDay: "late afternoon",
        key: "warm low sun through mountain haze",
        fill: "cool sky bounce from stone courtyard",
        atmosphere: "thin mist with restrained volumetric depth",
      },
      environment: {
        architecture: [
          "stone training courtyard",
          "timber sect halls",
          "mountain ridgeline",
          "suspended jade bell",
        ],
        dressing: [
          "training racks",
          "sect banners",
          "worn practice marks",
          "distant observing disciples",
        ],
        ambientMotion: [
          "mist drift",
          "banner movement",
          "robe movement",
          "subtle bell sway",
        ],
      },
      interaction: {
        playerActorId: lin.id,
        canonicalCommitRequired: true,
        freeformIntentSupported: true,
        lowConsequencePresentation: true,
      },
    },
  };
}

export function serializeXianxiaRenderPack(
  pack: XianxiaRenderPackV1
): string {
  return JSON.stringify(pack, null, 2) + "\n";
}
