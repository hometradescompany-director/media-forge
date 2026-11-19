# Media Forge service-level objectives

Status: **targets only** until production telemetry exists.

When operated live, measure:
- render/generation request success rate;
- provider availability separately by provider;
- queue age and completion latency;
- handoff/provenance validation failures;
- rights-evidence validation failures;
- p95/p99 end-to-end generation latency.

Numerical targets should follow representative production telemetry, not be invented from development runs.
