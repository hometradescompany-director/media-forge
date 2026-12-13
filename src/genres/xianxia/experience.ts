import type { XianxiaAgencySession } from "./agency.js";
import {
  narrateCommittedXianxiaTurn,
  type XianxiaNarration,
  type XianxiaNarrator,
  type XianxiaNarratorLens,
} from "./narrator.js";
import {
  projectXianxiaSystem,
  type XianxiaSystemProfile,
  type XianxiaSystemProjection,
} from "./system.js";
import { projectionFrontier, type XianxiaProjectionTurn } from "./projection-boundary.js";

export interface XianxiaExperience {
  narration: XianxiaNarration;
  system: XianxiaSystemProjection | null;
}

/**
 * Player-facing projection after canon has already been resolved and committed.
 *
 * Resolution decides reality. Narration renders it. A System, when present,
 * comments on it. Neither projection receives mutation authority.
 */
export async function projectXianxiaExperience(
  session: XianxiaAgencySession,
  turn: XianxiaProjectionTurn,
  narrator: XianxiaNarrator,
  lens: XianxiaNarratorLens,
  systemProfile: XianxiaSystemProfile | null
): Promise<XianxiaExperience> {
  const copy = structuredClone(turn);
  projectionFrontier(session, copy);
  const system = systemProfile ? projectXianxiaSystem(session, copy, systemProfile) : null;
  return {
    narration: await narrateCommittedXianxiaTurn(copy, narrator, lens, session),
    system,
  };
}
