# Media Forge

Media Forge is the root product in this repository. World Weaver — the
infinite continuity canvas — is its first application and interface surface.

## Identity and lineage

- Repository: `hometradescompany-director/media-forge` (public repository; reuse remains subject to its license)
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

A bounded playable entry point now runs directly against the repository's real
Xianxia agency runtime:

```bash
npm install
npm run play:xianxia
```

The CLI now asks **What do you do?** instead of presenting a finite verb
menu. Existing immediate verbs such as **force**, **guile**, and **restraint**
still resolve through their established world rules. Any other non-empty player
instruction can enter canon as an **open endeavour** after explicit
confirmation.

An open endeavour is deliberately not a wish-fulfilment shortcut. The runtime
records that the character has begun pursuing the stated goal while preserving
the evidence boundary that no unsupported world effect has happened yet. Later
resolver-supported events may advance, redirect, falsify, or complete that
endeavour.

This gives the playable surface the first executable version of the Reality
Generator rule: **player intent is not limited by an authored action menu, but
world effects remain limited by causal support.**

This CLI is intentionally a thin surface over the existing runtime, not a
second world-state implementation. The published World Weaver UI remains the
intended graphical Agency Edition surface when its Lovable build pipeline is
available.

## World Weaver visual Agency surface

A browser-rendered Agency Edition surface now lives in `site/` and calls the same Xianxia runtime as the CLI. Choice selection creates a candidate only; explicit commit is required before the Reality Graph changes.

```bash
bun install
bun run demo:dev
```


## Engineering doctrine

For the shared **POS Systems / “Welcome to the Shit Show”** engineering posture and its application in this repository, see [README.POS.md](README.POS.md).


## Personhood game genome

The [progression chromosome](docs/PERSONHOOD_GAME_GENOME.md) defines independent maturity, wisdom, capability and compassion axes, the Middle Way and bounded incubation for the Palace/PAN and World game architecture. The runtime projects explicit event-backed assessments from the existing Reality Graph and exposes them in the protagonist’s own System status when present. No live PAN or world-server federation is implied.
