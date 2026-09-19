export type ConsentScope =
  | "capture"
  | "likeness"
  | "voice"
  | "performance_reuse"
  | "synthetic_derivative";

export type ConsentStatus = "granted" | "denied" | "unknown" | "expired";

export interface PerformerConsent {
  performerId: string;
  scope: ConsentScope;
  status: ConsentStatus;
  sourceId: string;
  effectiveAt: string;
  expiresAt?: string;
}

export function canUseConsent(
  consent: PerformerConsent,
  at: string
): boolean {
  if (consent.status !== "granted") return false;
  if (!consent.sourceId.trim()) throw new Error("Consent must preserve its source");
  if (Number.isNaN(Date.parse(at)) || Number.isNaN(Date.parse(consent.effectiveAt))) {
    throw new Error("Consent dates must be valid ISO date-times");
  }
  if (Date.parse(at) < Date.parse(consent.effectiveAt)) return false;
  if (consent.expiresAt && Date.parse(at) >= Date.parse(consent.expiresAt)) return false;
  return true;
}

export function requireConsent(
  records: readonly PerformerConsent[],
  performerId: string,
  scope: ConsentScope,
  at: string
): PerformerConsent {
  const match = records.find(
    record => record.performerId === performerId && record.scope === scope
  );
  if (!match || !canUseConsent(match, at)) {
    throw new Error(`Missing valid ${scope} consent for ${performerId}`);
  }
  return match;
}
