# Media Forge

Media Forge is the root product in this repository: a continuity-native media
production system for building worlds that can remain coherent while humans and
AI keep changing them.

World Weaver is the first application and interface surface. Reality Engine is
the state-transition evaluation runtime beneath it.

## Identity and lineage

- Repository: `hometradescompany-director/media-forge` (private)
- Root product: **Media Forge**
- First application surface: **World Weaver**
- Simulation / evaluation runtime: **Reality Engine**
- Historical / current names for the same lineage: **The Forge**,
  **MindForge**, **World Weaver**. These are aliases along one continuous
  lineage; this repository's creation is a custody event, not the origin of
  the Forge.
- Current Lovable project id: `995593f6-bb03-4373-a951-10f637970a0d`

## Product boundary

**Media Forge** owns the product boundary, project/workspace identity and the
contracts connecting authoring, simulation and export.

**World Weaver** owns authoring projections: worlds, entities, relationships,
timelines, scenes and user-authored state-transition proposals.

**Reality Engine** owns deterministic evaluation of proposed state transitions
against a supplied world state. It produces outcomes and evidence. It does not
silently rewrite canon.

A state change becomes canon only through an explicit commit event.

## Truth boundary

Media Forge owns its own narrative, world, media and production truth. The
Forge codebase is product-owned and lives here; it was never part of Atlas, so
no extraction from Atlas occurred or was required.

## Atlas relationship

Atlas remains the federation / continuity host only. The declared seam is
`ForgeMediaHandoff/v1` — currently a declaration/contract boundary; no live
transport, token or endpoint is implied by this repository's existence.

Cross-boundary references must be opaque and pseudonymous. Media Forge does not
copy Atlas-owned identity or stewardship records into its own truth store.

## Start here

- [Commercial package](docs/product-package.md)
- [Architecture](docs/architecture.md)
