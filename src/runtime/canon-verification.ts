import { RealityGraph } from "../reality-graph.js";
import type { RealityCanonCommitReceipt } from "./canon-commit.js";

export type RealityCanonReceiptFindingCode =
  | "missing_event"
  | "event_order_mismatch"
  | "world_mismatch"
  | "committer_mismatch"
  | "commit_time_mismatch"
  | "frontier_mismatch";

export interface RealityCanonReceiptFinding {
  code: RealityCanonReceiptFindingCode;
  message: string;
  eventId?: string;
}

export interface RealityCanonReceiptVerification {
  valid: boolean;
  findings: readonly RealityCanonReceiptFinding[];
}

export function verifyRealityCanonCommitReceipt(
  graph: RealityGraph,
  receipt: RealityCanonCommitReceipt
): RealityCanonReceiptVerification {
  const findings: RealityCanonReceiptFinding[] = [];
  const events = graph.events();
  const positions = new Map(
    events.map((event, index) => [event.id, index] as const)
  );

  const emittedPositions: number[] = [];

  for (const eventId of receipt.emittedEventIds) {
    const position = positions.get(eventId);
    if (position === undefined) {
      findings.push({
        code: "missing_event",
        message: "Receipt event is absent from Reality Graph",
        eventId,
      });
      continue;
    }

    emittedPositions.push(position);
    const event = events[position];

    if (event.worldId !== receipt.worldId) {
      findings.push({
        code: "world_mismatch",
        message: "Receipt event belongs to another world",
        eventId,
      });
    }

    if (event.provenance.actorId !== receipt.committedBy) {
      findings.push({
        code: "committer_mismatch",
        message: "Receipt event actor does not match committedBy",
        eventId,
      });
    }

    if (
      event.occurredAt !== receipt.committedAt ||
      event.recordedAt !== receipt.committedAt
    ) {
      findings.push({
        code: "commit_time_mismatch",
        message: "Receipt event timestamp does not match committedAt",
        eventId,
      });
    }
  }

  for (let index = 1; index < emittedPositions.length; index += 1) {
    if (emittedPositions[index] <= emittedPositions[index - 1]) {
      findings.push({
        code: "event_order_mismatch",
        message: "Receipt events are not ordered as committed",
      });
      break;
    }
  }

  if (
    receipt.parentEventCountBefore + receipt.emittedEventIds.length !==
    receipt.parentEventCountAfter
  ) {
    findings.push({
      code: "frontier_mismatch",
      message: "Receipt event counts are internally inconsistent",
    });
  }

  return {
    valid: findings.length === 0,
    findings,
  };
}
