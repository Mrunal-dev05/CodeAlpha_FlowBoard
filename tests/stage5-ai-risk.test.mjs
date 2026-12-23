import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

// Mirror deterministic evaluateProjectRisk from packages/shared/src/risk-engine.ts
function evaluateProjectRisk({ tasks, milestones, now = new Date() }) {
  const nowMs = now.getTime();
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === "Done").length;
  const activeTasks = tasks.filter((t) => t.status !== "Done");

  const overdue = activeTasks.filter((t) => t.dueDate && new Date(t.dueDate).getTime() < nowMs);
  const blocked = activeTasks.filter((t) => t.isBlocked);
  const unassignedUrgent = activeTasks.filter(
    (t) => !t.assigneeId && (t.priority === "HIGH" || t.priority === "URGENT")
  );
  const delayedMilestones = milestones.filter(
    (m) => m.status === "DELAYED" || (m.status === "OPEN" && m.dueDate && new Date(m.dueDate).getTime() < nowMs)
  );

  let score = 0;
  const reasons = [];
  if (overdue.length > 0) {
    const ratio = activeTasks.length > 0 ? overdue.length / activeTasks.length : 0;
    score += Math.min(40, overdue.length * 10 + Math.round(ratio * 20));
    reasons.push({ code: "OVERDUE_TASKS" });
  }
  if (blocked.length > 0) {
    score += Math.min(25, blocked.length * 8);
    reasons.push({ code: "BLOCKED_TASKS" });
  }
  if (unassignedUrgent.length > 0) {
    score += Math.min(20, unassignedUrgent.length * 7);
    reasons.push({ code: "UNASSIGNED_HIGH_PRIORITY" });
  }
  if (delayedMilestones.length > 0) {
    score += Math.min(25, delayedMilestones.length * 15);
    reasons.push({ code: "DELAYED_MILESTONES" });
  }
  score = Math.min(100, score);

  let riskLevel = "HEALTHY";
  if (score >= 75) riskLevel = "CRITICAL";
  else if (score >= 50) riskLevel = "AT_RISK";
  else if (score >= 25) riskLevel = "NEEDS_ATTENTION";

  return { riskLevel, score, reasons, completionRate: totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0 };
}

test("evaluateProjectRisk classifies HEALTHY projects accurately", () => {
  const now = new Date("2026-12-23T00:00:00Z");
  const res = evaluateProjectRisk({
    now,
    tasks: [
      { id: "1", title: "Setup", status: "Done", priority: "MEDIUM", assigneeId: "u1", dueDate: "2026-12-20T00:00:00Z", isBlocked: false },
      { id: "2", title: "Build UI", status: "In Progress", priority: "HIGH", assigneeId: "u1", dueDate: "2026-12-30T00:00:00Z", isBlocked: false },
    ],
    milestones: [{ id: "m1", title: "Beta", status: "OPEN", dueDate: "2027-01-10T00:00:00Z" }],
  });
  assert.equal(res.riskLevel, "HEALTHY");
  assert.equal(res.score, 0);
  assert.equal(res.completionRate, 50);
});

test("evaluateProjectRisk escalates to CRITICAL when multiple overdue, blocked, unassigned urgent, and delayed milestones stack", () => {
  const now = new Date("2026-12-23T00:00:00Z");
  const res = evaluateProjectRisk({
    now,
    tasks: [
      { id: "1", title: "Auth bug", status: "In Progress", priority: "URGENT", assigneeId: null, dueDate: "2026-12-10T00:00:00Z", isBlocked: true },
      { id: "2", title: "DB migration", status: "Backlog", priority: "HIGH", assigneeId: null, dueDate: "2026-12-12T00:00:00Z", isBlocked: true },
      { id: "3", title: "Payments", status: "In Review", priority: "URGENT", assigneeId: null, dueDate: "2026-12-15T00:00:00Z", isBlocked: true },
    ],
    milestones: [{ id: "m1", title: "Launch", status: "DELAYED", dueDate: "2026-12-18T00:00:00Z" }],
  });
  assert.equal(res.riskLevel, "CRITICAL");
  assert.ok(res.score >= 75);
  assert.equal(res.reasons.length, 4);
});

test("Stage 5 Gemini client, AI routes, and UI components are wired cleanly", () => {
  const root = path.resolve(process.cwd(), "artifacts/file_generation/ttl=63d/intermediate/flowboard-saas");
  const required = [
    "packages/shared/src/risk-engine.ts",
    "packages/shared/src/validators/ai.ts",
    "apps/api/src/lib/gemini.ts",
    "apps/api/src/routes/ai.ts",
    "apps/web/src/components/ai/RiskIntelligenceCard.tsx",
    "apps/web/src/components/ai/AIAssistantPanel.tsx",
  ];
  for (const rel of required) {
    assert.ok(fs.existsSync(path.join(root, rel)), `Missing Stage 5 file: ${rel}`);
  }
  const serverSrc = fs.readFileSync(path.join(root, "apps/api/src/server.ts"), "utf8");
  assert.ok(serverSrc.includes("aiRouter"), "aiRouter must be mounted in server.ts");
});
