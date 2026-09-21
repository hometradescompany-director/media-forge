# Xianxia Narrator/System Train 103: Projection immutability test

**Standing:** draft contract/falsification slice.

## Purpose
Deepen the qa boundary while keeping canonical reality event-backed and independently replayable.

## Contract
- **Projection immutability test** operates over committed state, never replacing it.
- Preserve source-event provenance and typed uncertainty.
- UI/session/chronicle projections remain reconstructable from canonical history.
- Narrator/System projections must not mutate canon.
- Equivalent replay must preserve world outcomes independent of presentation.

## Falsification
Fails if a projection becomes a source of truth, resume changes history, replay diverges without typed cause, or presentation mutates canonical state.
