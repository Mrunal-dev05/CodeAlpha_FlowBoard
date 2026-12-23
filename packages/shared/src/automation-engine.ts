export interface AutomationConditions {
  priorityIn?: string[];
  statusEquals?: string;
  onlyUnassigned?: boolean;
}

export interface AutomationEventPayload {
  priority?: string;
  status?: string;
  assigneeId?: string | null;
  [key: string]: unknown;
}

/**
 * Evaluates structured trigger conditions against an incoming domain event.
 */
export function matchesAutomationConditions(
  conditions: AutomationConditions | null | undefined,
  payload: AutomationEventPayload
): boolean {
  if (!conditions) return true;
  if (
    conditions.priorityIn &&
    conditions.priorityIn.length > 0 &&
    (!payload.priority || !conditions.priorityIn.includes(payload.priority))
  ) {
    return false;
  }
  if (
    conditions.statusEquals &&
    payload.status !== conditions.statusEquals
  ) {
    return false;
  }
  if (conditions.onlyUnassigned && payload.assigneeId) {
    return false;
  }
  return true;
}

/**
 * Builds a deterministic idempotency key so BullMQ retries or duplicate
 * scheduler ticks never execute the same automation twice for one event bucket.
 */
export function buildAutomationIdempotencyKey(
  automationId: string,
  resourceId: string,
  eventBucket: string
): string {
  return `auto:${automationId}:res:${resourceId}:bucket:${eventBucket}`;
}

export interface AnalyticsTaskRow {
  id: string;
  status: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  assigneeId: string | null;
  assigneeName?: string | null;
  dueDate: Date | string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface WorkspaceAnalyticsResult {
  totals: {
    totalTasks: number;
    completedTasks: number;
    inProgressTasks: number;
    overdueTasks: number;
    completionRate: number;
  };
  byStatus: Array<{ status: string; count: number }>;
  byPriority: Array<{ priority: string; count: number }>;
  workload: Array<{ memberId: string; name: string; activeTasks: number; completedTasks: number }>;
  burndown: Array<{ date: string; remaining: number; completed: number }>;
}

export function computeWorkspaceAnalytics(
  tasks: AnalyticsTaskRow[],
  now: Date = new Date(),
  daysWindow = 14
): WorkspaceAnalyticsResult {
  const nowMs = now.getTime();
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === "Done").length;
  const inProgressTasks = tasks.filter((t) => t.status === "In Progress").length;
  const overdueTasks = tasks.filter(
    (t) => t.status !== "Done" && t.dueDate && new Date(t.dueDate).getTime() < nowMs
  ).length;

  const statusMap = new Map<string, number>();
  const priorityMap = new Map<string, number>([
    ["URGENT", 0],
    ["HIGH", 0],
    ["MEDIUM", 0],
    ["LOW", 0],
  ]);
  const workloadMap = new Map<
    string,
    { memberId: string; name: string; activeTasks: number; completedTasks: number }
  >();

  for (const t of tasks) {
    statusMap.set(t.status, (statusMap.get(t.status) ?? 0) + 1);
    priorityMap.set(t.priority, (priorityMap.get(t.priority) ?? 0) + 1);

    const key = t.assigneeId ?? "unassigned";
    const name = t.assigneeName || (t.assigneeId ? "Member" : "Unassigned");
    const entry = workloadMap.get(key) ?? {
      memberId: key,
      name,
      activeTasks: 0,
      completedTasks: 0,
    };
    if (t.status === "Done") entry.completedTasks += 1;
    else entry.activeTasks += 1;
    workloadMap.set(key, entry);
  }

  // Rolling burndown over the past N days
  const burndown: WorkspaceAnalyticsResult["burndown"] = [];
  for (let i = daysWindow - 1; i >= 0; i--) {
    const dayEnd = new Date(nowMs - i * 86400000);
    dayEnd.setHours(23, 59, 59, 999);
    const dayMs = dayEnd.getTime();
    const createdByDay = tasks.filter(
      (t) => new Date(t.createdAt).getTime() <= dayMs
    );
    const doneByDay = createdByDay.filter(
      (t) => t.status === "Done" && new Date(t.updatedAt).getTime() <= dayMs
    ).length;

    burndown.push({
      date: dayEnd.toISOString().slice(0, 10),
      remaining: Math.max(0, createdByDay.length - doneByDay),
      completed: doneByDay,
    });
  }

  return {
    totals: {
      totalTasks,
      completedTasks,
      inProgressTasks,
      overdueTasks,
      completionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
    },
    byStatus: Array.from(statusMap.entries()).map(([status, count]) => ({
      status,
      count,
    })),
    byPriority: Array.from(priorityMap.entries()).map(([priority, count]) => ({
      priority,
      count,
    })),
    workload: Array.from(workloadMap.values()).sort(
      (a, b) => b.activeTasks - a.activeTasks
    ),
    burndown,
  };
}
