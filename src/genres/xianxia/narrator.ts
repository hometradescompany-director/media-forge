import type { XianxiaAgencySession } from "./agency.js";
import { knowledgeNarratorFacts, projectXianxiaKnowledge } from "./knowledge.js";
import type { NarrativeSignal } from "../../runtime/intent-resolution.js";
import type { XianxiaRenderPacket } from "./turn.js";
import { boundedNarratorPacket, type XianxiaProjectionTurn } from "./projection-boundary.js";

export type XianxiaNarratorVoice =
  | "cinematic"
  | "literary"
  | "terse"
  | "comedic"
  | "horror"
  | "documentary"
  | "cultivation-epic";

export interface XianxiaNarratorLens {
  id: string;
  voice: XianxiaNarratorVoice;
  person: "first" | "second" | "third";
  tense: "past" | "present";
  omniscience: "bounded" | "omniscient";
}

export interface XianxiaNarration {
  standing: "derived_presentation";
  canMutateCanon: false;
  lens: XianxiaNarratorLens;
  prose: string;
  immutableFacts: readonly string[];
  signals: readonly NarrativeSignal[];
  sourceEventIds: readonly string[];
}

export interface XianxiaNarrator {
  narrate(packet: XianxiaRenderPacket, lens: XianxiaNarratorLens): Promise<string>;
}

function sentence(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  return /[.!?]$/.test(trimmed) ? trimmed : trimmed + ".";
}

/**
 * A deterministic fallback narrator.
 *
 * It can only render information already present in the committed render packet.
 * It cannot mutate the Reality Graph, invent canon, or turn author directives
 * into world truth.
 */
export class DeterministicXianxiaNarrator implements XianxiaNarrator {
  async narrate(packet: XianxiaRenderPacket, lens: XianxiaNarratorLens): Promise<string> {
    const facts = packet.immutableFacts.map(sentence).join(" ");
    const signals = packet.narrativeSignals.map(signal => sentence(signal.text)).join(" ");
    const lead =
      lens.voice === "terse"
        ? ""
        : lens.voice === "documentary"
          ? "Recorded outcome. "
          : lens.voice === "cultivation-epic"
            ? "Heaven kept no counsel with desire; consequence answered instead. "
            : "";
    return (lead + facts + (signals ? " " + signals : "")).trim();
  }
}

export async function narrateCommittedXianxiaTurn(
  turn: XianxiaProjectionTurn,
  narrator: XianxiaNarrator,
  lens: XianxiaNarratorLens,
  session?: XianxiaAgencySession
): Promise<XianxiaNarration> {
  const packet = lens.omniscience === "bounded"
    ? boundedNarratorPacket(turn) : structuredClone(turn.packet);
  const knowledge = lens.omniscience === "bounded" && session
    ? projectXianxiaKnowledge(session, turn) : undefined;
  if (knowledge) packet.immutableFacts = [...packet.immutableFacts, ...knowledgeNarratorFacts(knowledge)];
  const snapshot = structuredClone(packet);
  const sourceEventIds = [...new Set([
    ...turn.packet.sourceEventIds,
    ...(knowledge?.facts.flatMap(fact => [fact.sourceEventId, fact.observationEventId]) ?? []),
  ])];
  const lensSnapshot = structuredClone(lens);
  let prose: string;
  try {
    prose = await narrator.narrate(structuredClone(packet), structuredClone(lensSnapshot));
    if (typeof prose !== "string" || !prose.trim()) throw new Error("Empty narration");
  } catch {
    prose = await new DeterministicXianxiaNarrator().narrate(packet, lensSnapshot);
  }
  return {
    standing: "derived_presentation",
    canMutateCanon: false,
    lens: lensSnapshot,
    prose,
    immutableFacts: snapshot.immutableFacts,
    signals: snapshot.narrativeSignals,
    sourceEventIds,
  };
}
