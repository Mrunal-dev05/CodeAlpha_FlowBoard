export type RiskLevel = "HEALTHY" | "NEEDS_ATTENTION" | "AT_RISK" | "CRITICAL";

export interface RiskTaskSnapshot {
  id: string;
  title: string;
  status: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  assigneeId: string | null;
  dueDate: Date | string | null;
  isBlocked: boolean;
}

export interface RiskMilestoneSnapshot {
  id: string;
  title: string;
  status: "OPEN" | "COMPLETED" | "DELAYED";
  dueDate: Date | string | null;
}

export interface ProjectRiskReport {
  riskLevel: RiskLevel;
  score: number; // 0 (healthy) to 100 (critical)
  metrics: {
    totalTasks: number;
    completedTasks: number;
    completionRate: number;
    overdueTasks: number;
    blockedTasks: number;
    unassignedHighPriority: number;
    delayedMilestones: number;
  };
  reasons: Array<{
    code: string;
    severity: "info" | "warning" | "critical";
    message: string;
    taskIds?: string[];
  }>;
}

/**
 * Deterministic, explainable Risk Intelligence Engine grounded solely in live
 * database records (never invented or hallucinated scores).
 */
export function evaluateProjectRisk(params: {
  tasks: RiskTaskSnapshot[];
  milestones: RiskMilestoneSnapshot[];
  now?: Date;
}): ProjectRiskReport {
  const nowMs = (params.now ?? new Date()).getTime();
  const totalTasks = params.tasks.length;
  const completedTasks = params.tasks.filter((t) => t.status === "Done").length;
  const activeTasks = params.tasks.filter((t) => t.status !== "Done");

  const overdue = activeTasks.filter(
    (t) => t.dueDate && new Date(t.dueDate).getTime() < nowMs
  );
  const blocked = activeTasks.filter((t) => t.isBlocked);
  const unassignedUrgent = activeTasks.filter(
    (t) => !t.assigneeId && (t.priority === "HIGH" || t.priority === "URGENT")
  );
  const delayedMilestones = params.milestones.filter(
    (m) =>
      m.status === "DELAYED" ||
      (m.status === "OPEN" && m.dueDate && new Date(m.dueDate).getTime() < nowMs)
  );

  let score = 0;
  const reasons: ProjectRiskReport["reasons"] = [];

  if (overdue.length > 0) {
    const overdueRatio = activeTasks.length > 0 ? overdue.length / activeTasks.length : 0;
    score += Math.min(40, overdue.length * 10 + Math.round(overdueRatio * 20));
    reasons.push({
      code: "OVERDUE_TASKS",
      severity: overdue.length >= 3 || overdueRatio >= 0.35 ? "critical" : "warning",
      message: `${overdue.length} active task(s) are past their due date.`,
      taskIds: overdue.slice(0, 5).map((t) => t.id),
    });
  }

  if (blocked.length > 0) {
    score += Math.min(25, blocked.length * 8);
    reasons.push({
      code: "BLOCKED_TASKS",
      severity: blocked.length >= 3 ? "critical" : "warning",
      message: `${blocked.length} task(s) are currently blocked by unfinished dependencies.`,
      taskIds: blocked.slice(0, 5).map((t) => t.id),
    });
  }

  if (unassignedUrgent.length > 0) {
    score += Math.min(20, unassignedUrgent.length * 7);
    reasons.push({
      code: "UNASSIGNED_HIGH_PRIORITY",
      severity: "warning",
      message: `${unassignedUrgent.length} HIGH or URGENT task(s) have no owner assigned.`,
      taskIds: unassignedUrgent.slice(0, 5).map((t) => t.id),
    });
  }

  if (delayedMilestones.length > 0) {
    score += Math.min(25, delayedMilestones.length * 15);
    reasons.push({
      code: "DELAYED_MILESTONES",
      severity: "critical",
      message: `${delayedMilestones.length} milestone(s) are delayed or past target date.`,
    });
  }

  score = Math.min(100, score);

  let riskLevel: RiskLevel = "HEALTHY";
  if (score >= 75) riskLevel = "CRITICAL";
  else if (score >= 50) riskLevel = "AT_RISK";
  else if (score >= 25) riskLevel = "NEEDS_ATTENTION";

  if (reasons.length === 0) {
    reasons.push({
      code: "ON_TRACK",
      severity: "info",
      message:
        totalTasks === 0
          ? "No active tasks yet. Add tasks and due dates to monitor delivery health."
          : "All tracked tasks and milestones are on schedule with zero blockers.",
    });
  }

  return {
    riskLevel,
    score,
    metrics: {
      totalTasks,
      completedTasks,
      completionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
      overdueTasks: overdue.length,
      blockedTasks: blocked.length,
      unassignedHighPriority: unassignedUrgent.length,
      delayedMilestones: delayedMilestones.length,
    },
    reasons,
  };
}
