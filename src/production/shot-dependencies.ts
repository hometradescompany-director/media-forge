export interface ShotDependency {
  fromShotId: string;
  toShotId: string;
  reason: string;
}

export interface ShotDependencyGraph {
  shots: readonly string[];
  dependencies: readonly ShotDependency[];
}

export function validateShotDependencyGraph(
  graph: ShotDependencyGraph
): void {
  const shots = new Set(graph.shots);

  for (const dependency of graph.dependencies) {
    if (!shots.has(dependency.fromShotId) || !shots.has(dependency.toShotId)) {
      throw new Error("Shot dependency references an unknown shot");
    }
    if (dependency.fromShotId === dependency.toShotId) {
      throw new Error("Shot cannot depend on itself");
    }
    if (!dependency.reason.trim()) {
      throw new Error("Shot dependency must preserve a reason");
    }
  }
}

export function topologicalShotOrder(
  graph: ShotDependencyGraph
): string[] {
  validateShotDependencyGraph(graph);

  const incoming = new Map<string, number>(graph.shots.map(id => [id, 0]));
  const outgoing = new Map(graph.shots.map(id => [id, [] as string[]] as const));

  for (const dependency of graph.dependencies) {
    outgoing.get(dependency.fromShotId)!.push(dependency.toShotId);
    incoming.set(
      dependency.toShotId,
      (incoming.get(dependency.toShotId) ?? 0) + 1
    );
  }

  const ready = [...graph.shots]
    .filter(id => incoming.get(id) === 0)
    .sort();

  const ordered: string[] = [];

  while (ready.length > 0) {
    const next = ready.shift()!;
    ordered.push(next);

    for (const target of outgoing.get(next) ?? []) {
      const remaining = (incoming.get(target) ?? 0) - 1;
      incoming.set(target, remaining);
      if (remaining === 0) {
        ready.push(target);
        ready.sort();
      }
    }
  }

  if (ordered.length !== graph.shots.length) {
    throw new Error("Shot dependency graph contains a cycle");
  }

  return ordered;
}
