/**
 * Computes a fractional floating-point Kanban position between two neighbor cards
 * without requiring a full column re-index on every drag-and-drop.
 */
export function computeKanbanPosition(
  prevPos: number | null | undefined,
  nextPos: number | null | undefined
): number {
  const hasPrev = typeof prevPos === "number" && Number.isFinite(prevPos);
  const hasNext = typeof nextPos === "number" && Number.isFinite(nextPos);

  if (!hasPrev && !hasNext) return 1000;
  if (!hasPrev && hasNext) return nextPos / 2;
  if (hasPrev && !hasNext) return prevPos + 1000;
  return ((prevPos as number) + (nextPos as number)) / 2;
}

export interface DependencyEdge {
  taskId: string;
  blockerId: string;
}

/**
 * Checks whether adding an edge (taskId is blocked by blockerId) introduces
 * a cycle in the directed dependency graph.
 */
export function wouldCreateDependencyCycle(
  existingEdges: DependencyEdge[],
  taskId: string,
  blockerId: string
): boolean {
  if (taskId === blockerId) return true;

  // Build adjacency list: node -> nodes it depends on (blockers)
  const graph = new Map<string, string[]>();
  for (const edge of existingEdges) {
    const list = graph.get(edge.taskId) ?? [];
    list.push(edge.blockerId);
    graph.set(edge.taskId, list);
  }

  // BFS from blockerId: if we can reach taskId, adding taskId -> blockerId forms a cycle
  const visited = new Set<string>();
  const queue: string[] = [blockerId];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current === taskId) return true;
    if (visited.has(current)) continue;
    visited.add(current);

    const neighbors = graph.get(current) ?? [];
    for (const next of neighbors) {
      if (!visited.has(next)) {
        queue.push(next);
      }
    }
  }

  return false;
}

export interface TimelineSpan {
  leftPercent: number;
  widthPercent: number;
  clamped: boolean;
}

/**
 * Projects a task's start/due dates onto a horizontal Timeline/Gantt window.
 */
export function computeTimelineSpan(
  windowStartMs: number,
  windowEndMs: number,
  taskStartMs: number,
  taskEndMs: number
): TimelineSpan | null {
  const total = windowEndMs - windowStartMs;
  if (total <= 0) return null;
  if (taskEndMs < windowStartMs || taskStartMs > windowEndMs) return null;

  const clampedStart = Math.max(windowStartMs, taskStartMs);
  const clampedEnd = Math.min(windowEndMs, Math.max(taskEndMs, taskStartMs + 86400000));

  const leftPercent = ((clampedStart - windowStartMs) / total) * 100;
  const widthPercent = Math.max(3, ((clampedEnd - clampedStart) / total) * 100);

  return {
    leftPercent: Number(leftPercent.toFixed(2)),
    widthPercent: Number(Math.min(100 - leftPercent, widthPercent).toFixed(2)),
    clamped: clampedStart !== taskStartMs || clampedEnd !== taskEndMs,
  };
}
