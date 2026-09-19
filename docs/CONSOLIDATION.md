# Media Forge consolidation map

This branch establishes the green Reality Graph / production stack as the
governing implementation line.

The earlier PR #2–#6 stack remains useful provenance, but it is not the line to
continue building on because it introduced a parallel world-state core and its
CI currently fails before install.

## Migration map

- PR #2 commercial positioning -> retained as product doctrine, not a second
  runtime.
- PR #3 World Weaver / Reality Engine -> re-expressed against the Reality Graph
  through proposal/evaluation modules in the governing stack.
- PR #4 one-hop consequence propagation -> re-expressed as bounded consequence
  evaluation over Reality Graph mutations.
- PR #5 replay -> re-expressed by rebuilding a Reality Graph from its
  append-only event history.
- PR #6 media capability vocabulary, MediaManifest and Continuity Loom -> ported
  here.

## Governing boundaries

- Reality Graph owns persistent world-state projection from events.
- Production modules own bounded production decisions and findings.
- MediaManifest is a **derived projection**, not a second lineage store.
- Continuity Loom remains **EXPERIMENTAL**.
- Provider adapters translate into Media Forge vocabulary. Providers never
  become canonical.
- Atlas may federate through declared contracts, but Media Forge remains the
  authority for media/product truth.
