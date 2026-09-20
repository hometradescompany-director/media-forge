import type { XianxiaRenderPackV1 } from "./render-pack.js";

export const XIANXIA_RENDER_FACET_CONTRACT = "XianxiaRenderFacet/v1" as const;

export type XianxiaRenderFacetDomain =
  | "identity"
  | "geometry"
  | "material"
  | "motion"
  | "camera"
  | "lighting"
  | "audio"
  | "vfx"
  | "interaction"
  | "continuity"
  | "world"
  | "technical";

export type XianxiaRenderFacetPriority = "critical" | "high" | "normal" | "deferred";

export interface XianxiaRenderFacetV1 {
  contract: typeof XIANXIA_RENDER_FACET_CONTRACT;
  standing: "derived_projection";
  facetId: string;
  worldId: string;
  eventCount: number;
  subjectId: string;
  subjectVersion: number | null;
  role: string;
  domain: XianxiaRenderFacetDomain;
  priority: XianxiaRenderFacetPriority;
  dependencies: readonly string[];
  sourceEventIds: readonly string[];
  invalidation: {
    eventCount: number;
    subjectVersion: number | null;
    reason: string;
  };
  payload: Readonly<Record<string, unknown>>;
}

interface FacetBlueprint {
  role: string;
  domain: XianxiaRenderFacetDomain;
  priority: XianxiaRenderFacetPriority;
  purpose: string;
  payload?: Readonly<Record<string, unknown>>;
}

const worldBlueprints: readonly FacetBlueprint[] = [
  { role: "identity", domain: "identity", priority: "critical", purpose: "Stable renderer identity for the Xianxia world." },
  { role: "genre-tone", domain: "world", priority: "critical", purpose: "Genre and tonal constraints for all downstream art direction." },
  { role: "scale-ladder", domain: "world", priority: "high", purpose: "Spatial and narrative scale progression from character to world." },
  { role: "geography", domain: "world", priority: "normal", purpose: "Geographic language and terrain assumptions for the opening region.", payload: { terrain: ["mountain sect terraces", "valley haze", "distant ridgelines"], topology: "vertical mountain institution" } },
  { role: "traversal", domain: "world", priority: "normal", purpose: "Movement language across world scale.", payload: { modes: ["walking", "martial sprint", "stairs", "courtyard circulation"], lockedOut: ["instant teleport as default traversal"] } },
  { role: "time-model", domain: "world", priority: "normal", purpose: "Time presentation contract for deterministic scene lighting.", payload: { opening: "late afternoon", progression: "event-driven", rendererOwnsTime: false } },
  { role: "weather", domain: "world", priority: "normal", purpose: "Weather envelope for environmental rendering.", payload: { opening: "clear mountain haze", extremesDeferred: true } },
  { role: "ecology", domain: "world", priority: "deferred", purpose: "Living-world ecological cues without inventing canon.", payload: { cues: ["mountain pines", "moss", "wind-borne seed", "insects at distance"], standing: "candidate" } },
  { role: "culture", domain: "world", priority: "normal", purpose: "Cultural visual grammar for clothing, architecture and social staging.", payload: { cues: ["martial institution", "discipline", "hierarchy", "training culture"], standing: "candidate" } },
  { role: "economy", domain: "world", priority: "deferred", purpose: "Material scarcity and wealth cues for props and costume.", payload: { openingAssumption: "practical training economy", luxury: "rare and signposted" } },
  { role: "institutions", domain: "world", priority: "high", purpose: "Institutional visual distinction anchored on Azure Cloud Sect.", payload: { openingInstitutionId: "faction:azure-cloud", authorityFromRender: false } },
  { role: "continuity", domain: "continuity", priority: "critical", purpose: "World-level render continuity and invalidation envelope." },
];

const characterBlueprints: readonly FacetBlueprint[] = [
  { role: "identity", domain: "identity", priority: "critical", purpose: "Character identity lock and source version." },
  { role: "body", domain: "geometry", priority: "high", purpose: "Body silhouette and readable combat proportions." },
  { role: "face", domain: "geometry", priority: "high", purpose: "Face continuity placeholder for future approved identity art.", payload: { exactFace: "unresolved", preserveAcrossFrames: true } },
  { role: "hair", domain: "geometry", priority: "normal", purpose: "Hair massing and motion continuity.", payload: { standing: "candidate", physics: "restrained, readable motion" } },
  { role: "wardrobe", domain: "material", priority: "high", purpose: "Wardrobe construction and continuity." },
  { role: "equipment", domain: "material", priority: "normal", purpose: "Equipment envelope without granting unearned canon assets.", payload: { default: "training-grade", upgradesRequireCanon: true } },
  { role: "palette", domain: "material", priority: "normal", purpose: "Character-local palette." },
  { role: "materials", domain: "material", priority: "normal", purpose: "Character material response." },
  { role: "motion-idle", domain: "motion", priority: "normal", purpose: "Idle pose and breathing language.", payload: { cadence: "calm alert", looping: true } },
  { role: "motion-traversal", domain: "motion", priority: "normal", purpose: "Walk, turn and reposition movement language.", payload: { weight: "grounded", snapTurns: false } },
  { role: "motion-combat", domain: "motion", priority: "high", purpose: "Combat readability and anticipation.", payload: { telegraphing: "readable", cancelPolicy: "player-agency-first" } },
  { role: "cultivation-fx", domain: "vfx", priority: "normal", purpose: "Cultivation visual effects bounded by canonical realm and qi.", payload: { exaggeration: "restrained", sourceStateRequired: true } },
  { role: "audio-voice", domain: "audio", priority: "deferred", purpose: "Voice identity placeholder without synthesizing an unapproved performer.", payload: { performer: "unassigned", syntheticVoiceAuthority: false } },
  { role: "audio-foley", domain: "audio", priority: "normal", purpose: "Cloth, step, weapon and body movement foley.", payload: { layers: ["cloth", "footstep", "gear", "breath"] } },
  { role: "damage-states", domain: "vfx", priority: "normal", purpose: "Visual state changes must follow canonical consequence state.", payload: { rendererMayInventInjury: false } },
  { role: "continuity", domain: "continuity", priority: "critical", purpose: "Per-character continuity locks and version invalidation." },
];

const sectBlueprints: readonly FacetBlueprint[] = [
  { role: "identity", domain: "identity", priority: "critical", purpose: "Sect identity and source version." },
  { role: "architecture", domain: "geometry", priority: "high", purpose: "Sect-wide architectural language." },
  { role: "heraldry", domain: "material", priority: "normal", purpose: "Candidate symbols and trim rules.", payload: { exactEmblem: "unresolved", doNotInventCanonSeal: true } },
  { role: "palette", domain: "material", priority: "normal", purpose: "Sect palette inheritance." },
  { role: "materials", domain: "material", priority: "normal", purpose: "Sect material vocabulary." },
  { role: "crowd-language", domain: "motion", priority: "normal", purpose: "Background disciple staging and movement.", payload: { density: "sparse-to-moderate", heroOcclusion: "avoid" } },
  { role: "ritual", domain: "interaction", priority: "deferred", purpose: "Institutional ritual placeholders kept non-canonical.", payload: { standing: "candidate_only" } },
  { role: "audio", domain: "audio", priority: "normal", purpose: "Sect environmental audio motifs.", payload: { cues: ["distant bells", "training impacts", "wind through halls"] } },
  { role: "lighting", domain: "lighting", priority: "normal", purpose: "Institution-scale lighting response.", payload: { interiorExteriorContrast: "warm timber / cool mountain air" } },
  { role: "spatial", domain: "geometry", priority: "high", purpose: "Spatial hierarchy between courtyard, halls and mountain edge." },
  { role: "continuity", domain: "continuity", priority: "critical", purpose: "Sect continuity and art-direction lock envelope." },
  { role: "lod", domain: "technical", priority: "normal", purpose: "Institution render level-of-detail guidance.", payload: { near: "full geometry", mid: "silhouette-preserving", far: "mass and roofline" } },
];

const locationBlueprints: readonly FacetBlueprint[] = [
  { role: "identity", domain: "identity", priority: "critical", purpose: "Location identity and source version." },
  { role: "layout", domain: "geometry", priority: "critical", purpose: "Playable layout and encounter spacing.", payload: { shape: "open courtyard", occlusion: "low", circulation: "perimeter plus central duel space" } },
  { role: "landmarks", domain: "geometry", priority: "high", purpose: "Persistent navigation landmarks.", payload: { anchors: ["jade bell", "training hall", "mountain edge"] } },
  { role: "surfaces", domain: "material", priority: "normal", purpose: "Ground and structural surface language.", payload: { surfaces: ["worn stone", "aged timber", "jade", "bronze"] } },
  { role: "palette", domain: "material", priority: "normal", purpose: "Location-local palette." },
  { role: "materials", domain: "material", priority: "normal", purpose: "Material response and weathering." },
  { role: "weathering", domain: "material", priority: "normal", purpose: "Age and use without visual ruin.", payload: { cues: ["foot wear", "rain streaks", "polished hand contact"], decay: "maintained institution" } },
  { role: "props", domain: "geometry", priority: "normal", purpose: "Prop dressing for readable martial use.", payload: { props: ["training racks", "practice posts", "water basin", "banners"] } },
  { role: "crowd", domain: "motion", priority: "normal", purpose: "Witness placement consistent with current scene state.", payload: { role: "observers", crowdControl: "never block player camera" } },
  { role: "lighting-day", domain: "lighting", priority: "high", purpose: "Late-afternoon default light rig." },
  { role: "lighting-dusk", domain: "lighting", priority: "deferred", purpose: "Dusk continuation rig derived from the same location.", payload: { standing: "candidate", sourceTimeTransitionRequired: true } },
  { role: "audio", domain: "audio", priority: "normal", purpose: "Location ambience bed.", payload: { bed: ["wind", "cloth", "distant training", "bell resonance"] } },
  { role: "ambient-motion", domain: "motion", priority: "normal", purpose: "Environmental motion budget." },
  { role: "collision", domain: "technical", priority: "high", purpose: "Collision guidance for a playable space.", payload: { centralArena: "clear", landmarks: "solid", decorativeClutter: "non-blocking" } },
  { role: "navigation", domain: "interaction", priority: "high", purpose: "Player navigation and readable exits.", payload: { routes: ["hall", "courtyard edge", "mountain path"], forcedRoute: false } },
  { role: "continuity", domain: "continuity", priority: "critical", purpose: "Location continuity locks and invalidation." },
];

const sceneBlueprints: readonly FacetBlueprint[] = [
  { role: "identity", domain: "identity", priority: "critical", purpose: "Opening-scene identity and renderer scope." },
  { role: "blocking", domain: "geometry", priority: "critical", purpose: "Initial spatial blocking for player and rival.", payload: { player: "near foreground", rival: "readable duel distance", witnesses: "perimeter" } },
  { role: "spawn", domain: "interaction", priority: "critical", purpose: "Initial player spawn and control handoff.", payload: { control: "player immediately", cinematicLock: false } },
  { role: "camera-player", domain: "camera", priority: "critical", purpose: "Primary third-person playable camera." },
  { role: "camera-dialogue", domain: "camera", priority: "normal", purpose: "Dialogue framing that does not steal agency.", payload: { cuts: "optional", returnToPlayer: "immediate" } },
  { role: "camera-combat", domain: "camera", priority: "high", purpose: "Combat framing and opponent readability.", payload: { keepOpponentReadable: true, avoidMotionSickness: true } },
  { role: "camera-reveal", domain: "camera", priority: "normal", purpose: "Landmark and world-scale reveal grammar.", payload: { trigger: "player-led or explicit scene beat", duration: "brief" } },
  { role: "camera-traversal", domain: "camera", priority: "normal", purpose: "Traversal camera easing.", payload: { horizonStability: "high", acceleration: "gentle" } },
  { role: "lighting", domain: "lighting", priority: "high", purpose: "Scene-local lighting rig." },
  { role: "exposure", domain: "lighting", priority: "normal", purpose: "Exposure adaptation and readability.", payload: { preserveFaces: true, preserveSky: true, dramaticClipping: false } },
  { role: "atmosphere", domain: "vfx", priority: "normal", purpose: "Mist and depth cues.", payload: { mist: "thin", particles: "sparse", readabilityFirst: true } },
  { role: "weather", domain: "vfx", priority: "deferred", purpose: "Scene weather layer inherited from world.", payload: { opening: "dry clear haze" } },
  { role: "audio", domain: "audio", priority: "high", purpose: "Diegetic scene mix.", payload: { focus: ["dialogue", "footsteps", "bell", "wind"], dynamicRange: "comfortable" } },
  { role: "music", domain: "audio", priority: "normal", purpose: "Non-diegetic music guidance.", payload: { opening: "restrained tension", duckUnderDialogue: true, noForcedTriumph: true } },
  { role: "vfx", domain: "vfx", priority: "normal", purpose: "Scene-wide VFX budget and hierarchy.", payload: { cultivation: "state-driven", environment: "subtle", spectacle: "earned" } },
  { role: "interaction", domain: "interaction", priority: "critical", purpose: "Freeform player interaction contract." },
  { role: "agency-boundary", domain: "interaction", priority: "critical", purpose: "Renderer cannot turn presentation into canon.", payload: { proposeThenConfirm: true, rendererAuthority: "none" } },
  { role: "accessibility", domain: "interaction", priority: "high", purpose: "Low-strain play guidance.", payload: { oneHandFriendly: true, largeTargets: true, holdActionsAvoided: true, motionReductionSupported: true } },
  { role: "performance-budget", domain: "technical", priority: "high", purpose: "Opening scene performance budget.", payload: { visibleCharacters: "2 primary + sparse background", expensiveEffects: "bounded", gracefulDegradation: true } },
  { role: "continuity", domain: "continuity", priority: "critical", purpose: "Scene continuity lock and source invalidation." },
];

const systemBlueprints: readonly FacetBlueprint[] = [
  { role: "render-policy", domain: "technical", priority: "critical", purpose: "Global render truth/authority policy." },
  { role: "provenance", domain: "continuity", priority: "critical", purpose: "Source Reality Event lineage for every renderer projection." },
  { role: "dependency-graph", domain: "technical", priority: "high", purpose: "Facet dependency declarations for incremental work." },
  { role: "invalidation", domain: "technical", priority: "high", purpose: "Cache invalidation contract tied to event count and source versions." },
  { role: "lod-policy", domain: "technical", priority: "normal", purpose: "Shared quality degradation ladder.", payload: { tiers: ["hero", "near", "mid", "far"], preserve: ["identity", "silhouette", "interaction readability"] } },
  { role: "asset-naming", domain: "technical", priority: "normal", purpose: "Deterministic renderer asset naming.", payload: { rule: "world/subject/facet/version", stableIds: true } },
  { role: "deterministic-export", domain: "technical", priority: "high", purpose: "Stable JSON materialization for diffable render runs.", payload: { sort: "facetId", prettyJson: true } },
  { role: "provider-neutrality", domain: "technical", priority: "critical", purpose: "No render provider becomes canonical.", payload: { providerMayAuthorCanon: false, unresolvedCapability: "typed absence" } },
];

function entityById(pack: XianxiaRenderPackV1, id: string) {
  const entity = pack.entities.find(candidate => candidate.id === id);
  if (!entity) throw new Error("Missing render entity: " + id);
  return entity;
}

function sourceVersion(pack: XianxiaRenderPackV1, subjectId: string): number | null {
  if (subjectId === pack.world.id) return pack.world.sourceVersion;
  if (subjectId === pack.scene.id) return null;
  if (subjectId === "system:render") return null;
  return entityById(pack, subjectId).sourceVersion;
}

function subjectPayload(
  pack: XianxiaRenderPackV1,
  subjectId: string,
  blueprint: FacetBlueprint
): Readonly<Record<string, unknown>> {
  if (subjectId === pack.world.id) {
    return {
      purpose: blueprint.purpose,
      role: blueprint.role,
      world: pack.world,
      ...(blueprint.payload ?? {}),
    };
  }

  if (subjectId === pack.scene.id) {
    return {
      purpose: blueprint.purpose,
      role: blueprint.role,
      scene: pack.scene,
      ...(blueprint.payload ?? {}),
    };
  }

  if (subjectId === "system:render") {
    return {
      purpose: blueprint.purpose,
      role: blueprint.role,
      renderPolicy: pack.renderPolicy,
      ...(blueprint.payload ?? {}),
    };
  }

  const entity = entityById(pack, subjectId);
  return {
    purpose: blueprint.purpose,
    role: blueprint.role,
    entity: {
      id: entity.id,
      kind: entity.kind,
      name: entity.name,
      sourceVersion: entity.sourceVersion,
      state: entity.state,
      render: entity.render,
    },
    ...(blueprint.payload ?? {}),
  };
}

function makeFacets(
  pack: XianxiaRenderPackV1,
  subjectId: string,
  blueprints: readonly FacetBlueprint[],
  sharedDependencies: readonly string[]
): XianxiaRenderFacetV1[] {
  return blueprints.map(blueprint => ({
    contract: XIANXIA_RENDER_FACET_CONTRACT,
    standing: "derived_projection",
    facetId: "facet:" + subjectId + ":" + blueprint.role,
    worldId: pack.worldId,
    eventCount: pack.eventCount,
    subjectId,
    subjectVersion: sourceVersion(pack, subjectId),
    role: blueprint.role,
    domain: blueprint.domain,
    priority: blueprint.priority,
    dependencies: [...sharedDependencies],
    sourceEventIds: [...pack.sourceEventIds],
    invalidation: {
      eventCount: pack.eventCount,
      subjectVersion: sourceVersion(pack, subjectId),
      reason: "Regenerate when Reality Graph event count or source subject version changes.",
    },
    payload: subjectPayload(pack, subjectId, blueprint),
  }));
}

export function buildXianxiaRenderFacets(
  pack: XianxiaRenderPackV1
): readonly XianxiaRenderFacetV1[] {
  const lin = pack.entities.find(entity => entity.id.includes("lin-jian"));
  const wei = pack.entities.find(entity => entity.id.includes("wei-rong"));
  const sect = pack.entities.find(entity => entity.kind === "faction");
  const location = pack.entities.find(entity => entity.id === pack.scene.locationId);

  if (!lin || !wei || !sect || !location) {
    throw new Error("Xianxia render facet lattice requires opening cast and location.");
  }

  const base = ["render-pack:" + pack.contract];
  const facets = [
    ...makeFacets(pack, pack.world.id, worldBlueprints, base),
    ...makeFacets(pack, lin.id, characterBlueprints, [...base, "subject:" + lin.id]),
    ...makeFacets(pack, wei.id, characterBlueprints, [...base, "subject:" + wei.id]),
    ...makeFacets(pack, sect.id, sectBlueprints, [...base, "subject:" + sect.id]),
    ...makeFacets(pack, location.id, locationBlueprints, [...base, "subject:" + location.id]),
    ...makeFacets(pack, pack.scene.id, sceneBlueprints, [...base, "scene:" + pack.scene.id]),
    ...makeFacets(pack, "system:render", systemBlueprints, base),
  ].sort((a, b) => a.facetId.localeCompare(b.facetId));

  if (facets.length !== 100) {
    throw new Error("Xianxia render facet lattice must contain exactly 100 facets; got " + facets.length);
  }

  return facets;
}

export function buildXianxiaRenderFacetIndex(
  facets: readonly XianxiaRenderFacetV1[]
) {
  return {
    contract: "XianxiaRenderFacetIndex/v1" as const,
    standing: "derived_projection" as const,
    facetCount: facets.length,
    facets: facets.map(facet => ({
      facetId: facet.facetId,
      subjectId: facet.subjectId,
      subjectVersion: facet.subjectVersion,
      domain: facet.domain,
      role: facet.role,
      priority: facet.priority,
      path:
        "facets/" +
        facet.subjectId.replaceAll(":", "-") +
        "/" +
        facet.role +
        ".json",
      dependencies: [...facet.dependencies],
    })),
  };
}

export function buildXianxiaRenderDependencyGraph(
  facets: readonly XianxiaRenderFacetV1[]
) {
  return {
    contract: "XianxiaRenderDependencyGraph/v1" as const,
    standing: "derived_projection" as const,
    nodes: facets.map(facet => ({
      id: facet.facetId,
      subjectId: facet.subjectId,
      domain: facet.domain,
    })),
    edges: facets.flatMap(facet =>
      facet.dependencies.map(dependency => ({
        from: dependency,
        to: facet.facetId,
        kind: "depends_on" as const,
      }))
    ),
  };
}
