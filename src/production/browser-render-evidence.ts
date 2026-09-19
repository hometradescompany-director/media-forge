export const BROWSER_RENDER_SMOKE_CONTRACT = "BrowserRenderSmokeEvidence/v1" as const;

export type BrowserProbeName =
  | "canvas2d"
  | "webgl"
  | "webAudio"
  | "videoPlayback";

export interface BrowserProbeOutcome {
  readonly name: BrowserProbeName;
  readonly ok: boolean;
  readonly detail?: string;
}

export interface BrowserRenderSmokeEvidenceV1 {
  readonly contract: typeof BROWSER_RENDER_SMOKE_CONTRACT;
  readonly fixture: "media-forge-browser-smoke/v1";
  readonly browserName: string;
  readonly browserVersion: string;
  readonly userAgent: string;
  readonly platform: string;
  readonly gpuRenderer: string | null;
  readonly observedAt: string;
  readonly probes: readonly BrowserProbeOutcome[];
}

const nonEmpty = (value: string): boolean => value.trim().length > 0;

export function validateBrowserRenderSmokeEvidence(
  evidence: BrowserRenderSmokeEvidenceV1,
): string[] {
  const violations: string[] = [];
  if (evidence.contract !== BROWSER_RENDER_SMOKE_CONTRACT) {
    violations.push("unexpected browser smoke evidence contract.");
  }
  if (evidence.fixture !== "media-forge-browser-smoke/v1") {
    violations.push("unexpected browser smoke fixture identity.");
  }
  if (!nonEmpty(evidence.browserName)) violations.push("browserName must be non-empty.");
  if (!nonEmpty(evidence.browserVersion)) violations.push("browserVersion must be non-empty.");
  if (!nonEmpty(evidence.userAgent)) violations.push("userAgent must be non-empty.");
  if (!nonEmpty(evidence.platform)) violations.push("platform must be non-empty.");
  if (Number.isNaN(Date.parse(evidence.observedAt))) {
    violations.push("observedAt must be a timestamp.");
  }

  const expected = new Set<BrowserProbeName>([
    "canvas2d",
    "webgl",
    "webAudio",
    "videoPlayback",
  ]);
  const seen = new Set<BrowserProbeName>();
  for (const probe of evidence.probes) {
    if (!expected.has(probe.name)) violations.push(`unsupported probe: ${probe.name}`);
    if (seen.has(probe.name)) violations.push(`duplicate probe: ${probe.name}`);
    seen.add(probe.name);
  }
  for (const name of expected) {
    if (!seen.has(name)) violations.push(`missing probe: ${name}`);
  }
  return violations;
}

export function browserSmokePassed(evidence: BrowserRenderSmokeEvidenceV1): boolean {
  return (
    validateBrowserRenderSmokeEvidence(evidence).length === 0 &&
    evidence.probes.every((probe) => probe.ok)
  );
}
