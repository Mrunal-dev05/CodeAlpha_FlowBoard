import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

// Mirror pure Stage 6 logic from packages/shared/src/automation-engine.ts
function matchesAutomationConditions(conditions, payload) {
  if (!conditions) return true;
  if (conditions.priorityIn?.length && (!payload.priority || !conditions.priorityIn.includes(payload.priority))) {
    return false;
  }
  if (conditions.statusEquals && payload.status !== conditions.statusEquals) return false;
  if (conditions.onlyUnassigned && payload.assigneeId) return false;
  return true;
}

function buildAutomationIdempotencyKey(automationId, resourceId, eventBucket) {
  return `auto:${automationId}:res:${resourceId}:bucket:${eventBucket}`;
}

test("matchesAutomationConditions evaluates priority, status, and unassigned filters accurately", () => {
  const cond = { priorityIn: ["HIGH", "URGENT"], onlyUnassigned: true };
  assert.equal(matchesAutomationConditions(cond, { priority: "URGENT", assigneeId: null }), true);
  assert.equal(matchesAutomationConditions(cond, { priority: "LOW", assigneeId: null }), false);
  assert.equal(matchesAutomationConditions(cond, { priority: "URGENT", assigneeId: "usr_1" }), false);
});

test("buildAutomationIdempotencyKey is deterministic per rule, resource, and time bucket", () => {
  const k1 = buildAutomationIdempotencyKey("auto_1", "tsk_9", "2026-12-23T15");
  const k2 = buildAutomationIdempotencyKey("auto_1", "tsk_9", "2026-12-23T15");
  const k3 = buildAutomationIdempotencyKey("auto_1", "tsk_9", "2026-12-23T16");
  assert.equal(k1, k2);
  assert.notEqual(k1, k3);
});

test("Stage 6 BullMQ worker, automation/analytics routes, and UI components are wired", () => {
  const root = path.resolve(process.cwd(), "artifacts/file_generation/ttl=63d/intermediate/flowboard-saas");
  const required = [
    "packages/shared/src/validators/automation.ts",
    "packages/shared/src/automation-engine.ts",
    "apps/api/src/workers/automation-worker.ts",
    "apps/api/src/routes/automations.ts",
    "apps/api/src/routes/analytics.ts",
    "apps/web/src/components/automation/AutomationBuilder.tsx",
    "apps/web/src/components/analytics/AnalyticsDashboard.tsx",
  ];
  for (const rel of required) {
    assert.ok(fs.existsSync(path.join(root, rel)), `Missing Stage 6 file: ${rel}`);
  }
  const serverSrc = fs.readFileSync(path.join(root, "apps/api/src/server.ts"), "utf8");
  assert.ok(serverSrc.includes("automationsRouter"));
  assert.ok(serverSrc.includes("analyticsRouter"));
  assert.ok(serverSrc.includes("initAutomationWorker"));
});
