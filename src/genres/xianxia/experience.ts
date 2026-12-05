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
import type { XianxiaCommittedTurn } from "./turn.js";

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
  turn: XianxiaCommittedTurn,
  narrator: XianxiaNarrator,
  lens: XianxiaNarratorLens,
  systemProfile: XianxiaSystemProfile | null
): Promise<XianxiaExperience> {
  return {
    narration: await narrateCommittedXianxiaTurn(turn, narrator, lens),
    system: systemProfile ? projectXianxiaSystem(session, turn, systemProfile) : null,
  };
}
