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

A bounded playable entry point now runs directly against the repository's real
Xianxia agency runtime:

```bash
npm install
npm run play:xianxia
```

The player selects **force**, **guile**, or **restraint**. A choice is first
proposed and becomes canonical only after explicit confirmation. Every committed
choice changes Lin Jian's state, produces a chronicle beat, and appends to the
same in-session Reality Graph event history.

This CLI is intentionally a thin surface over the existing runtime, not a
second world-state implementation. The published World Weaver UI remains the
intended graphical Agency Edition surface when its Lovable build pipeline is
available.
\n## World Weaver visual Agency surface\n\nA browser-rendered Agency Edition surface now lives in `site/` and calls the same Xianxia runtime as the CLI. Choice selection creates a candidate only; explicit commit is required before the Reality Graph changes.\n\n```bash\nbun install\nbun run demo:dev\n```\n

## Engineering doctrine

For the shared **POS Systems / “Welcome to the Shit Show”** engineering posture and its application in this repository, see [README.POS.md](README.POS.md).
