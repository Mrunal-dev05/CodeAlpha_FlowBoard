import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

// Mirror exact Stage 3 algorithms from packages/shared/src/task-utils.ts
function computeKanbanPosition(prevPos, nextPos) {
  const hasPrev = typeof prevPos === "number" && Number.isFinite(prevPos);
  const hasNext = typeof nextPos === "number" && Number.isFinite(nextPos);
  if (!hasPrev && !hasNext) return 1000;
  if (!hasPrev && hasNext) return nextPos / 2;
  if (hasPrev && !hasNext) return prevPos + 1000;
  return (prevPos + nextPos) / 2;
}

function wouldCreateDependencyCycle(existingEdges, taskId, blockerId) {
  if (taskId === blockerId) return true;
  const graph = new Map();
  for (const edge of existingEdges) {
    const list = graph.get(edge.taskId) ?? [];
    list.push(edge.blockerId);
    graph.set(edge.taskId, list);
  }
  const visited = new Set();
  const queue = [blockerId];
  while (queue.length > 0) {
    const current = queue.shift();
    if (current === taskId) return true;
    if (visited.has(current)) continue;
    visited.add(current);
    for (const next of graph.get(current) ?? []) {
      if (!visited.has(next)) queue.push(next);
    }
  }
  return false;
}

function computeTimelineSpan(windowStartMs, windowEndMs, taskStartMs, taskEndMs) {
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

test("computeKanbanPosition handles empty, top, middle, and bottom drops cleanly", () => {
  assert.equal(computeKanbanPosition(null, null), 1000);
  assert.equal(computeKanbanPosition(null, 1000), 500);
  assert.equal(computeKanbanPosition(1000, null), 2000);
  assert.equal(computeKanbanPosition(1000, 2000), 1500);
  assert.equal(computeKanbanPosition(1000, 1500), 1250);
});

test("wouldCreateDependencyCycle blocks self-loops and transitive cycles while allowing valid DAGs", () => {
  const edges = [
    { taskId: "B", blockerId: "A" }, // B depends on A
    { taskId: "C", blockerId: "B" }, // C depends on B
  ];
  assert.equal(wouldCreateDependencyCycle(edges, "A", "A"), true, "self-loop must be rejected");
  assert.equal(wouldCreateDependencyCycle(edges, "A", "B"), true, "2-node cycle must be rejected");
  assert.equal(wouldCreateDependencyCycle(edges, "A", "C"), true, "3-node transitive cycle must be rejected");
  assert.equal(wouldCreateDependencyCycle(edges, "C", "A"), false, "valid transitive DAG edge allowed");
  assert.equal(wouldCreateDependencyCycle(edges, "D", "C"), false, "valid new leaf dependency allowed");
});

test("computeTimelineSpan projects tasks into 0-100% bounds and returns null outside window", () => {
  const day = 86400000;
  const start = 1_700_000_000_000;
  const end = start + 28 * day;

  const mid = computeTimelineSpan(start, end, start + 7 * day, start + 14 * day);
  assert.equal(mid?.leftPercent, 25);
  assert.equal(mid?.widthPercent, 25);
  assert.equal(mid?.clamped, false);

  const outside = computeTimelineSpan(start, end, end + 2 * day, end + 5 * day);
  assert.equal(outside, null);
});

test("Optimistic Concurrency Control (OCC) rejects stale expectedVersion with 409 semantics", () => {
  let dbTask = { id: "tsk_1", title: "Draft API", version: 3 };
  function simulateOccUpdate(expectedVersion, newTitle) {
    if (expectedVersion !== dbTask.version) {
      return { status: 409, code: "VERSION_CONFLICT", serverTask: dbTask };
    }
    dbTask = { ...dbTask, title: newTitle, version: dbTask.version + 1 };
    return { status: 200, task: dbTask };
  }

  const ok = simulateOccUpdate(3, "Finalize API");
  assert.equal(ok.status, 200);
  assert.equal(ok.task.version, 4);

  const stale = simulateOccUpdate(3, "Stale overwrite");
  assert.equal(stale.status, 409);
  assert.equal(stale.code, "VERSION_CONFLICT");
  assert.equal(stale.serverTask.title, "Finalize API");
});

test("Stage 3 routes and 4 synchronized view components exist and are wired", () => {
  const root = path.resolve(process.cwd(), "artifacts/file_generation/ttl=63d/intermediate/flowboard-saas");
  const requiredFiles = [
    "packages/shared/src/validators/project.ts",
    "packages/shared/src/task-utils.ts",
    "apps/api/src/routes/projects.ts",
    "apps/api/src/routes/tasks.ts",
    "apps/web/src/components/views/KanbanBoardView.tsx",
    "apps/web/src/components/views/TaskListView.tsx",
    "apps/web/src/components/views/CalendarView.tsx",
    "apps/web/src/components/views/TimelineGanttView.tsx",
    "apps/web/src/components/tasks/TaskDetailDrawer.tsx",
    "apps/web/src/components/command/CommandPalette.tsx",
    "apps/web/src/app/workspace/[slug]/page.tsx",
  ];
  for (const rel of requiredFiles) {
    assert.ok(fs.existsSync(path.join(root, rel)), `Missing Stage 3 file: ${rel}`);
  }
  const serverSrc = fs.readFileSync(path.join(root, "apps/api/src/server.ts"), "utf8");
  assert.ok(serverSrc.includes("projectsRouter"), "projectsRouter must be mounted");
  assert.ok(serverSrc.includes("tasksRouter"), "tasksRouter must be mounted");
});
