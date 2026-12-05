# Xianxia narrator + System boundary

## Purpose

The player does not operate the Reality Graph through command-console verbs. Player language expresses intent. World rules resolve events. Canon is committed. Only then is experience rendered.

The player-facing chain is:

`player expression -> intent interpretation -> world resolution -> canon commit -> narrator projection -> optional diegetic System projection`

## Ownership

### World / Reality Graph
Owns canonical reality: actors, events, relationships, state, consequences, uncertainty and provenance.

### Intent Interpreter
Translates player expression into a candidate semantic intent frame. Interpretation is not outcome authority.

### Narrator
Owns presentation only. It may vary voice, tense, person and bounded perspective. It cannot create canon or mutate the graph.

### System
An optional in-world interface or actor. A System may expose status, warnings, observations, quests, shops, skills or inventory according to its world profile. It can be ancient, commercial, sect-issued, ancestral, corrupted, fallible or absent.

The System is never the source of truth. Every profile has `canMutateCanon: false`.

## Product rule

"Punch boss", "kill boss" and similarly compressed verbs remain valid test-harness shorthand and semantic-intent fixtures. They are not the desired player experience.

Player experience should accept natural intent such as:

> Keep talking, drift toward the pillar, and watch whether his stance changes when the elder looks away.

The world resolves what that attempt actually causes. The narrator turns committed facts into experience. The System may comment on the same committed facts from its bounded in-world perspective.

## No-king-state compatibility

No projection is sovereign:
- player desire does not determine outcome;
- narrator prose does not determine truth;
- System notices do not determine truth;
- model interpretation does not determine truth;
- canon remains event-backed Reality Graph state.

## Recovered implementation and remaining gates

This recovery reconciles draft PR #128 against the current persistent Reality
Graph and open-endeavour contracts. Composition validates the receipt against
the committed event span and reconstructs a historical frontier. The System
reads only the protagonist's own status at that frontier, not the latest graph.
A deferred ambition remains deferred, rather than becoming a successful act.

Bounded narration withholds raw facts, signals, directives and event IDs from
the adapter until an explicit world visibility classifier is implemented.
Consequently its fallback is deliberately sparse; System warning/observation
capabilities remain declared but withheld. Projection results retain lineage
for trusted callers; do not expose provenance IDs directly to untrusted clients.
Omniscient narration is a trusted author/debug lens, not an authorization
mechanism. A narrator receives cloned data and returns presentation only;
arbitrary generated prose is not verified truth, and no mechanism commits it.
An adapter failure or empty result uses the deterministic fallback.

This in-process API does not sandbox arbitrary executable adapters, establish
tenant authorization, provide a live model connection, or implement a public
player-facing UI. Those are separate gates. The existing CLI remains a
developer-facing diagnostic surface. No federation or deployment is enabled.
