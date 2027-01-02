# Reality Canon Commit v0.2

**Status:** bounded runtime consolidation  
**Date:** 2026-09-21  
**Contract:** `RealityCanonCommit/v1`

## Purpose

Media Forge already separates candidate reality from canonical reality and can
evaluate bounded consequences. The missing generic seam was a reusable,
auditable commit gate between those two stages.

This slice adds that seam without creating another world-state store.

## Ownership

- **Reality Graph** remains the sole world-state authority.
- **Evaluation** remains responsible for deriving consequences and surfacing
  conflicts.
- **Production review** remains the reusable human-review primitive.
- **Canon policy** determines whether an evaluated proposal is admissible.
- **Canon commit** owns only the bounded transition from an admissible proposal
  to append-only Reality Events plus a commit receipt.
- **Canon verification** checks whether a retained receipt still resolves
  against the event field.

It does not own worlds, branches, provider execution, Atlas state, distributed
transactions, or business authorization.

## Lifecycle

```text
proposal
  -> consequence evaluation
  -> typed policy inspection
  -> optional human review binding
  -> complete event-plan build
  -> replay preflight against current history
  -> frontier check
  -> append-only commit
  -> receipt verification
```

## Policy inspection

`inspectRealityCanonCommit` returns typed findings instead of forcing every UI
or agent to discover admissibility by catching exceptions.

Current policy dimensions:

- explicit human committer;
- valid commit timestamp;
- optional prohibition on commits that predate their proposal;
- proposal/evaluation identity binding;
- proposal/evaluation target binding;
- unresolved conflict refusal;
- maximum derived-event fan-out;
- allowed truth states for derived mutations;
- optional explicit human approval;
- optional reviewer/committer identity equivalence.

The default policy remains compatible with the existing human-committer rule.
`REVIEWED_REALITY_CANON_COMMIT_POLICY` adds a separate approval receipt.

## Truth-state rule

Only the **explicit proposal** is automatically promoted to `canonical`.

Derived consequences retain the truth status produced by the rule that created
them. This prevents a causal/evaluation engine from laundering its own inferred
candidate into canon merely because a human accepted the direct proposal.

A stricter policy may additionally forbid derived `canonical` mutations.

## Preflight and stale-plan protection

The complete event plan is replayed against the current history before any live
append. This catches graph invariant failures before the first mutation lands.

The plan also records the parent event count and last event ID. If the Reality
Graph moves between preflight and application, the plan is refused and must be
rebuilt.

This is optimistic frontier binding for an in-memory event field. It is not a
database transaction or distributed lock.

## Receipt

A successful `RealityCanonCommit/v1` receipt preserves:

- proposal event ID;
- world ID;
- committer;
- commit timestamp;
- optional human-review receipt ID;
- parent event count before/after;
- parent frontier event ID;
- emitted event IDs;
- derived rule IDs.

`verifyRealityCanonCommitReceipt` resolves those IDs back against the event
field and checks world, actor, timestamp, order and receipt-count consistency.

## Failure table

| Condition | Behaviour |
| --- | --- |
| no committer | refuse |
| invalid timestamp | refuse |
| commit before proposal under governing policy | refuse |
| evaluation belongs to another proposal | refuse |
| evaluated direct target differs | refuse |
| unresolved consequence conflict | refuse |
| derived fan-out above policy | refuse |
| forbidden derived truth status | refuse |
| required human review absent | refuse |
| graph invariant fails during preflight | refuse before live append |
| graph frontier moves after preflight | refuse and rebuild |
| retained receipt no longer resolves | verification finding, never silent |

## Why this is not another authority layer

Canon policy is a gate over the existing Reality Graph and existing review
primitive. It stores no parallel world state. The receipt points back to event
IDs rather than copying world state.

## Boundary

This remains deterministic in-memory commit coordination. It is not proof of
production safety, multi-process atomicity, provider authorization, external
validation, or database durability. Those require separate evidence.
