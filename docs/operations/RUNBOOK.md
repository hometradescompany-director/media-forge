# Media Forge operational runbook

## Severity
- SEV-1: rights/consent boundary failure, private media exposure, credential leak, or destructive artifact corruption.
- SEV-2: major rendering/provider/handoff pipeline unavailable.
- SEV-3: bounded degradation with safe fallback.

## First response
1. Stop publication or provider execution if rights or scope are uncertain.
2. Preserve source refs, rights evidence, provider receipts, generated artifact ids, and source commit.
3. Revoke exposed credentials/tokens where applicable.
4. Roll back to the last known-good release when safer than live repair.
5. Re-run boundary and provenance checks before restoration.

Until a formal on-call rotation exists, repository ownership is the escalation path.
