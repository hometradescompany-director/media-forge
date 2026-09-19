export interface ContinuityLock {
  lockId: string;
  nodeId: string;
  fieldPath: string;
  expectedValue: unknown;
  reason: string;
  declaredBy: string;
}

export interface ContinuityFinding {
  lockId: string;
  nodeId: string;
  fieldPath: string;
  expectedValue: unknown;
  observedValue: unknown;
}

export function checkContinuityLock(
  lock: ContinuityLock,
  observedValue: unknown
): ContinuityFinding | null {
  if (!lock.reason.trim() || !lock.declaredBy.trim()) {
    throw new Error("Continuity locks need a reason and declarer");
  }
  return Object.is(lock.expectedValue, observedValue)
    ? null
    : {
        lockId: lock.lockId,
        nodeId: lock.nodeId,
        fieldPath: lock.fieldPath,
        expectedValue: lock.expectedValue,
        observedValue,
      };
}
