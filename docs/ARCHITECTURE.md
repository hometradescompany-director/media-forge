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


## Attention topology

The persistent-world runtime separates **world existence** from **attention**.

```text
Reality Graph
   |
   +--> finite SpotlightProjection
   |        |
   |        +--> foreground
   |
   +--> append-only RealityEvents
            |
            +--> causal wake
                     |
                     +--> bounded ContinuityWorkPlan
                              |
                              +--> background work
                              +--> deferred reality
```

This is a projection and scheduling topology, not a second truth store.

### Attention laws

1. Finite spotlight, persistent world.
2. Finite compute, persistent world.
3. Deferred does not mean deleted, demoted, frozen or irrelevant.
4. Causal relevance wakes continuity; elapsed wall-clock time does not have to.
5. A wake plan is attention metadata, not a state transition.
6. Attention planning never changes canon.
7. Projection inputs are bound to an observed event frontier; stale views do not silently operate on newer reality.

### Developmental provenance

#### 2026-09-20 — original spotlight / continuity / wake line

PRs #20, #25 and #26 first encoded the finite-spotlight, bounded-background and causal-wake ideas on the earlier WorldState / Reality Engine ancestry.

Those PRs are preserved as historical implementation events. Their CI runs failed on that retired line before product verification completed. They were subsequently superseded rather than rewritten or silently treated as successful.

#### 2026-09-20 — reconciled green attention line

The same architectural ideas were rebuilt directly on the governing Reality Graph:

- PR #27: finite spotlight over active Reality Graph topology;
- PR #28: bounded off-screen continuity work;
- PR #29: event-driven causal wake with source RealityEvent IDs preserved;
- PR #31: composed attention cycle joining spotlight, wake and background budget.

Observed validation:

- PR #27 head `1106bf6a4e9ca26f3e451c990720457658dd6d49`: `core-ci` success;
- PR #28 head `8386aa3e75b83758308b84a4bdff646aa1a62cad`: `core-ci` success;
- PR #29 head `403bc13c53ee29437b2c9a6c1a42efe3c3e022c9`: `core-ci` success;
- PR #31 head `ae324f4d70568802ecc4a5d5317839f458d48b0c`: `core-ci` success.

The earlier failed line and the later successful line remain separate provenance events connected by a supersession relationship. The current governing implementation is the green Reality Graph line.
