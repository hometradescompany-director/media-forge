import type { CaptureRecord } from "./capture.js";

export type PerformanceAssignmentKind =
  | "direct"
  | "understudy"
  | "stand_in"
  | "stunt_double"
  | "voice_double"
  | "motion_double"
  | "synthetic_extension";

export interface PerformanceAssignment {
  assignmentId: string;
  sceneId: string;
  performerId: string;
  representedNodeId: string;
  kind: PerformanceAssignmentKind;
  /**
   * Parent performance being substituted, inherited, extended, or reproduced.
   * Direct performances have no parent.
   */
  sourceAssignmentId?: string;
  declaredBy: string;
  note?: string;
}

export interface PerformanceLineage {
  assignmentId: string;
  sceneId: string;
  representedNodeId: string;
  assignmentIds: readonly string[];
  performerIds: readonly string[];
  representationDepth: number;
  /**
   * Performing a representation never promotes the performer into the
   * represented identity.
   */
  confersIdentity: false;
  /**
   * Production substitution never inherits the represented person's authority.
   */
  confersAuthority: false;
}

export interface CapturePerformanceBinding {
  captureId: string;
  assignmentId: string;
  performerId: string;
  representedNodeId: string;
}

function requireNonEmpty(value: string, label: string): void {
  if (!value.trim()) throw new Error(`${label} must not be empty`);
}

function assignmentMap(
  assignments: readonly PerformanceAssignment[]
): ReadonlyMap<string, PerformanceAssignment> {
  const byId = new Map<string, PerformanceAssignment>();

  for (const assignment of assignments) {
    requireNonEmpty(assignment.assignmentId, "Performance assignment ID");
    requireNonEmpty(assignment.sceneId, "Performance scene ID");
    requireNonEmpty(assignment.performerId, "Performer ID");
    requireNonEmpty(assignment.representedNodeId, "Represented node ID");
    requireNonEmpty(assignment.declaredBy, "Performance declarer");

    if (byId.has(assignment.assignmentId)) {
      throw new Error(
        `Duplicate performance assignment: ${assignment.assignmentId}`
      );
    }

    if (
      assignment.kind === "direct" &&
      assignment.sourceAssignmentId !== undefined
    ) {
      throw new Error("Direct performance cannot inherit another assignment");
    }

    if (
      assignment.kind !== "direct" &&
      !assignment.sourceAssignmentId?.trim()
    ) {
      throw new Error(
        `${assignment.kind} performance must reference a source assignment`
      );
    }

    if (assignment.sourceAssignmentId === assignment.assignmentId) {
      throw new Error("Performance assignment cannot inherit itself");
    }

    byId.set(assignment.assignmentId, assignment);
  }

  return byId;
}

function assertChainInvariants(
  byId: ReadonlyMap<string, PerformanceAssignment>,
  assignment: PerformanceAssignment
): void {
  const seen = new Set<string>();
  let current = assignment;

  while (true) {
    if (seen.has(current.assignmentId)) {
      throw new Error(
        `Performance lineage cycle detected at ${current.assignmentId}`
      );
    }
    seen.add(current.assignmentId);

    if (current.kind === "direct") return;

    const sourceId = current.sourceAssignmentId;
    if (!sourceId) {
      throw new Error(
        `Performance assignment ${current.assignmentId} has no source`
      );
    }

    const source = byId.get(sourceId);
    if (!source) {
      throw new Error(
        `Performance assignment ${current.assignmentId} references unknown source ${sourceId}`
      );
    }

    if (source.sceneId !== current.sceneId) {
      throw new Error(
        `Performance lineage cannot cross scenes: ${source.sceneId} -> ${current.sceneId}`
      );
    }

    if (source.representedNodeId !== current.representedNodeId) {
      throw new Error(
        `Performance substitution cannot silently change represented identity from ${source.representedNodeId} to ${current.representedNodeId}`
      );
    }

    if (source.performerId === current.performerId) {
      throw new Error(
        "Performance substitution must name a distinct substitute performer"
      );
    }

    current = source;
  }
}

export function validatePerformanceAssignments(
  assignments: readonly PerformanceAssignment[]
): void {
  const byId = assignmentMap(assignments);

  for (const assignment of assignments) {
    assertChainInvariants(byId, assignment);
  }
}

export function resolvePerformanceLineage(
  assignments: readonly PerformanceAssignment[],
  assignmentId: string
): PerformanceLineage {
  const byId = assignmentMap(assignments);
  const leaf = byId.get(assignmentId);

  if (!leaf) {
    throw new Error(`Unknown performance assignment: ${assignmentId}`);
  }

  assertChainInvariants(byId, leaf);

  const chain: PerformanceAssignment[] = [];
  let current = leaf;

  while (true) {
    chain.push(current);
    if (current.kind === "direct") break;
    current = byId.get(current.sourceAssignmentId!)!;
  }

  chain.reverse();

  return {
    assignmentId: leaf.assignmentId,
    sceneId: leaf.sceneId,
    representedNodeId: leaf.representedNodeId,
    assignmentIds: chain.map(item => item.assignmentId),
    performerIds: chain.map(item => item.performerId),
    representationDepth: chain.length - 1,
    confersIdentity: false,
    confersAuthority: false,
  };
}

/**
 * Bind explicit performance assignments to a concrete capture.
 *
 * This validates references only. Capture truth and performance-lineage truth
 * remain separate records.
 */
export function bindPerformancesToCapture(
  capture: CaptureRecord,
  assignments: readonly PerformanceAssignment[],
  assignmentIds: readonly string[]
): readonly CapturePerformanceBinding[] {
  validatePerformanceAssignments(assignments);

  const byId = new Map(
    assignments.map(assignment => [assignment.assignmentId, assignment] as const)
  );
  const capturedPerformers = new Set(capture.performerIds);
  const seen = new Set<string>();

  return assignmentIds.map(assignmentId => {
    if (seen.has(assignmentId)) {
      throw new Error(
        `Duplicate capture performance assignment: ${assignmentId}`
      );
    }
    seen.add(assignmentId);

    const assignment = byId.get(assignmentId);
    if (!assignment) {
      throw new Error(
        `Capture references unknown performance assignment: ${assignmentId}`
      );
    }

    if (assignment.sceneId !== capture.sceneId) {
      throw new Error(
        `Capture ${capture.captureId} and performance ${assignmentId} belong to different scenes`
      );
    }

    if (!capturedPerformers.has(assignment.performerId)) {
      throw new Error(
        `Capture ${capture.captureId} does not contain performer ${assignment.performerId}`
      );
    }

    return {
      captureId: capture.captureId,
      assignmentId,
      performerId: assignment.performerId,
      representedNodeId: assignment.representedNodeId,
    };
  });
}
