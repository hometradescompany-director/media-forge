# Xianxia Narrator/System Train 008: Unreliable narrator evidence boundary

**Standing:** draft contract/falsification slice. No runtime implementation is claimed by this PR unless explicitly added later.

## Purpose
Deepen the narrator boundary without creating a second source of truth beside the Reality Graph.

## Invariant
Player desire, model interpretation, narrator prose, and diegetic System output are projections or proposals. Canon remains event-backed world state.

## Contract
- Define the narrow responsibility implied by **Unreliable narrator evidence boundary**.
- Preserve source-event provenance for any projected claim.
- Do not grant narrator or System mutation authority.
- Unknown or unsupported state remains explicit rather than invented.
- The same committed event history must remain valid under another presentation lens.

## Falsification
This slice fails if it:
1. changes canonical world state merely by rendering or observing it;
2. leaks information outside the permitted perspective;
3. turns a requested outcome into a guaranteed outcome;
4. duplicates an existing truth store;
5. cannot identify the events/evidence behind its output.

## Relationship
Depends on PR #128, **Xianxia narrator + diegetic System core**. This PR exists to make one reviewable pressure point in the larger experience architecture.
