import type { NarrativeSignal } from "../../runtime/intent-resolution.js";
import type { XianxiaCommittedTurn, XianxiaRenderPacket } from "./turn.js";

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
  turn: XianxiaCommittedTurn,
  narrator: XianxiaNarrator,
  lens: XianxiaNarratorLens
): Promise<XianxiaNarration> {
  return {
    lens,
    prose: await narrator.narrate(turn.packet, lens),
    immutableFacts: [...turn.packet.immutableFacts],
    signals: [...turn.packet.narrativeSignals],
    sourceEventIds: [...turn.packet.sourceEventIds],
  };
}
