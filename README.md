# Media Forge

Media Forge is the root product in this repository. World Weaver — the
infinite continuity canvas — is its first application and interface surface.

## Identity and lineage

- Repository: `hometradescompany-director/media-forge` (private)
- Root product: **Media Forge**
- First application surface: **World Weaver**
- Historical / current names for the same lineage: **The Forge**,
  **MindForge**, **World Weaver**. These are aliases along one continuous
  lineage; this repository's creation is a custody event, not the origin of
  the Forge.
- Current Lovable project id: `995593f6-bb03-4373-a951-10f637970a0d`

## Truth boundary

Media Forge owns its own narrative, world, media and production truth. The
Forge codebase is product-owned and lives here; it was never part of Atlas,
so no extraction from Atlas occurred or was required.

## Atlas relationship

Atlas remains the federation / continuity host only. The declared seam is
`ForgeMediaHandoff/v1` — currently a declaration/contract boundary; no live
transport, token or endpoint is implied by this repository's existence.

## Playable Xianxia Agency Edition

The repo now contains a replayable Agency Edition entry point backed by the
real Xianxia runtime and Reality Graph:

```bash
npm install
npm run play:xianxia
```

The player can describe supported physical actions in ordinary language, for
example:

```text
draw my sword and defeat Wei Rong
feint while he is distracted, then strike without being seen
cripple his dantian but keep him alive
```

The semantic resolver evaluates the attempt against canonical world state
before anything becomes true. The proposed result is shown first and only
becomes canon after explicit confirmation. If the current rules cannot support
an action, the request stays non-canonical instead of being invented into the
world.

The original **force / guile / restraint** agency loop remains available as a
fallback for simpler actions.

### Continuity

Committed Reality Events are saved after each turn to:

```text
.reality-generator/xianxia-agency.json
```

Set `REALITY_GENERATOR_SAVE` to choose another path. On restart the event log
is replayed into the Reality Graph, so the world resumes from its actual
history rather than silently reseeding. Invalid or corrupted saves fail closed
and are not overwritten.

Useful commands inside the game are `status`, `history`, `save`, `new`,
`help`, and `quit`.

This CLI remains a thin interface over the existing runtime, not a second
world-state implementation. World Weaver remains the intended graphical Agency
Edition surface.
