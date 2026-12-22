# Sprint 100 / 036 — Contradiction neighborhood projection

**Status:** draft implementation slice  
**Date:** 2026-09-21

This PR deepens the Reality Graph's relationship diagnostics while preserving
the existing authority boundary. It is a derived projection only.

## Invariants

- Reality Graph remains the only world-state authority.
- No mutation, approval, or canon promotion occurs here.
- Superseded relationships are excluded from active diagnostics.
- Results are deterministic and sorted for receipt-friendly comparison.
- No parallel cache or registry is introduced.
- Order 666 / Swarm Home remains untouched.

## Review gate

Keep draft until CI is green and adjacent open PRs are checked for overlap.
Bounded unit tests establish deterministic behaviour only, not production scale
or external validity.
