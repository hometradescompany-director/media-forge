# Xianxia Narrator/System Train 010: Cultivation-epic narrator mode

**Standing:** draft contract/falsification slice. No runtime implementation is claimed by this PR unless explicitly added later.

## Purpose
Deepen the narrator boundary without creating a second source of truth beside the Reality Graph.

## Invariant
Player desire, model interpretation, narrator prose, and diegetic System output are projections or proposals. Canon remains event-backed world state.

## Contract
- Define the narrow responsibility implied by **Cultivation-epic narrator mode**.
- Preserve source-event provenance for projected claims.
- Do not grant narrator or System mutation authority.
- Unknown state remains explicit rather than invented.
- Re-rendering the same committed events through another lens must preserve canon.

## Falsification
Fails if presentation mutates canon, leaks forbidden perspective, guarantees requested outcomes, duplicates truth storage, or cannot identify evidence behind output.

## Relationship
Depends on PR #128 and the preceding stacked train slice.
