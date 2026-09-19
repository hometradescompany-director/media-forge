export interface TimeWindow {
  start: string;
  end: string;
}

export interface PerformerAvailability {
  performerId: string;
  windows: readonly TimeWindow[];
}

function asMillis(value: string): number {
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) {
    throw new Error(`Invalid ISO date-time: ${value}`);
  }
  return parsed;
}

export function validateWindow(window: TimeWindow): void {
  if (asMillis(window.start) >= asMillis(window.end)) {
    throw new Error("Availability window start must be before end");
  }
}

function intersectTwo(
  left: readonly TimeWindow[],
  right: readonly TimeWindow[]
): TimeWindow[] {
  const result: TimeWindow[] = [];

  for (const a of left) {
    validateWindow(a);
    for (const b of right) {
      validateWindow(b);
      const start = Math.max(asMillis(a.start), asMillis(b.start));
      const end = Math.min(asMillis(a.end), asMillis(b.end));
      if (start < end) {
        result.push({
          start: new Date(start).toISOString(),
          end: new Date(end).toISOString(),
        });
      }
    }
  }

  return result.sort((a, b) => asMillis(a.start) - asMillis(b.start));
}

export function intersectAvailability(
  availability: readonly PerformerAvailability[]
): TimeWindow[] {
  if (availability.length === 0) {
    return [];
  }

  const seen = new Set<string>();
  for (const entry of availability) {
    if (!entry.performerId.trim()) {
      throw new Error("Availability must name a performer");
    }
    if (seen.has(entry.performerId)) {
      throw new Error(`Duplicate availability for ${entry.performerId}`);
    }
    seen.add(entry.performerId);
    entry.windows.forEach(validateWindow);
  }

  let common = [...availability[0]!.windows];
  for (const entry of availability.slice(1)) {
    common = intersectTwo(common, entry.windows);
    if (common.length === 0) {
      break;
    }
  }

  return common;
}
