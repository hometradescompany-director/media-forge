# Media Forge Architecture

## Product boundary

Media Forge owns persistent narrative, world, continuity and production truth.
World Weaver is the primary topology canvas over that truth.

The repository is not an Atlas subsystem. Atlas may receive declared handoffs
through `ForgeMediaHandoff/v1`, but Media Forge remains authoritative for its
own worlds and production state.

## Core model

The first runtime primitive is an append-only **Reality Graph**.

A world is represented by typed nodes and relationships:

- worlds;
- characters;
- locations;
- factions;
- objects;
- rules;
- events;
- scenes;
- shots;
- production assets.

Relationships encode topology such as containment, membership, causation,
temporal order, contradiction, resolution and media representation.

Every mutation enters as a `RealityEvent` carrying provenance. The current
world state is a projection over those events rather than a mutable blob with
lost history.

## Why this exists

Film, television, games and synthetic media routinely separate canon,
production planning, generated assets and continuity notes into disconnected
systems. Media Forge treats them as views over one persistent reality model.

That gives later systems a common substrate for:

1. continuity checking;
2. scene and shot planning;
3. model-generated candidate content;
4. human canon approval;
5. asset lineage;
6. contradiction detection;
7. alternate timelines and branches;
8. production handoff.

## Truth states

`canonical` is not equivalent to `generated`.

Generated material may exist in the graph without governing the world. Candidate
material may be explored without rewriting established canon. Superseded
material remains historically addressable through the event log.

## Production seam

`ForgeMediaHandoff/v1` packages the minimum stable boundary required to hand
world continuity and shot targets to another production or federation system.

The handoff names event IDs rather than flattening their provenance. That keeps
the receiving system from silently converting a generated proposal into canon.

## Next runtime layers

The intended build order after the core graph is:

1. branch/timeline projections;
2. contradiction queries;
3. World Weaver graph viewport;
4. scene planner;
5. shot/asset dependency graph;
6. generation adapters;
7. review and canon-promotion workflow;
8. production package export.
