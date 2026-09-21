# Reality Canon Commit v0.1

**Status:** bounded runtime consolidation  
**Date:** 2026-09-21  
**Contract:** `RealityCanonCommit/v1`

## Purpose

Media Forge already separates candidate reality from canonical reality and can
evaluate one-hop consequences. The missing generic seam was a reusable commit
gate between those two stages.

This slice adds that seam without creating another world-state store.

## Ownership

- **Reality Graph** remains the sole world-state authority.
- **Evaluation** remains responsible for deriving consequences and surfacing
  conflicts.
- **Canon commit** owns only the bounded transition from an evaluated proposal
  to append-only Reality Events plus a commit receipt.

It does not own worlds, branches, review policy, provider execution, or Atlas
state.

## Behaviour

1. A proposal is evaluated first.
2. A human committer must be named explicitly.
3. Any unresolved evaluation conflict blocks the commit.
4. The full event plan is replayed against the current event history before
   the live graph is touched.
5. Only the explicit proposal is promoted to `canonical` automatically.
6. Derived consequences keep the truth status produced by their rule. The gate
   does not silently promote generated or candidate consequences.
7. A successful commit emits append-only events and returns a
   `RealityCanonCommit/v1` receipt linking the proposal, committer, timestamp,
   derived rule IDs, and emitted event IDs.

## Why the preflight matters

A multi-event commit can otherwise fail after the first append and leave the
Reality Graph partially changed. The preflight uses the existing replay
machinery against a temporary projection, so invalid versions, missing edge
endpoints, duplicate event IDs, and other graph invariants fail before any live
append occurs.

## Boundary

This is deterministic in-memory commit coordination. It is not a database
transaction, distributed lock, external approval service, or proof of
production safety.
