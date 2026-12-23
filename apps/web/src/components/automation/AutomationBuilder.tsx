"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Play, Plus, Power, Trash2, Workflow } from "lucide-react";
import { apiFetch } from "@/lib/api-client";

interface AutomationExecutionRow {
  id: string;
  status: "SUCCESS" | "FAILED" | "SKIPPED" | "RETRYING";
  executedAt: string;
  errorMessage?: string | null;
}

interface AutomationRule {
  id: string;
  name: string;
  enabled: boolean;
  trigger: string;
  action: string;
  executions: AutomationExecutionRow[];
}

const TRIGGERS = [
  "TASK_OVERDUE",
  "TASK_COMPLETED",
  "USER_MENTIONED",
  "DEADLINE_APPROACHING",
  "MILESTONE_TASKS_COMPLETED",
  "HIGH_PRIORITY_CREATED",
] as const;

const ACTIONS = [
  "NOTIFY_ASSIGNEE",
  "NOTIFY_PROJECT_MANAGER",
  "UPDATE_PROJECT_PROGRESS",
  "CREATE_REMINDER",
  "UPDATE_MILESTONE_STATUS",
  "SEND_NOTIFICATION",
] as const;

export function AutomationBuilder({ workspaceId }: { workspaceId: string }) {
  const [rules, setRules] = useState<AutomationRule[]>([]);
  const [name, setName] = useState("");
  const [trigger, setTrigger] = useState<string>("HIGH_PRIORITY_CREATED");
  const [action, setAction] = useState<string>("NOTIFY_PROJECT_MANAGER");
  const [priorityFilter, setPriorityFilter] = useState<string>("ALL");

  const loadRules = useCallback(async () => {
    if (!workspaceId) return;
    const res = await apiFetch<{ automations: AutomationRule[] }>(
      `/api/workspaces/${workspaceId}/automations`
    );
    setRules(res.automations);
  }, [workspaceId]);

  useEffect(() => {
    loadRules().catch(() => {});
  }, [loadRules]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    await apiFetch(`/api/workspaces/${workspaceId}/automations`, {
      method: "POST",
      body: JSON.stringify({
        name: name.trim(),
        trigger,
        action,
        conditions:
          priorityFilter === "ALL" ? {} : { priorityIn: [priorityFilter] },
      }),
    });
    setName("");
    await loadRules();
  }

  async function toggleRule(rule: AutomationRule) {
    await apiFetch(`/api/workspaces/${workspaceId}/automations/${rule.id}`, {
      method: "PATCH",
      body: JSON.stringify({ enabled: !rule.enabled }),
    });
    await loadRules();
  }

  async function deleteRule(id: string) {
    await apiFetch(`/api/workspaces/${workspaceId}/automations/${id}`, {
      method: "DELETE",
    });
    await loadRules();
  }

  async function runTestDispatch(rule: AutomationRule) {
    await apiFetch(`/api/workspaces/${workspaceId}/automations/dispatch`, {
      method: "POST",
      body: JSON.stringify({
        trigger: rule.trigger,
        resourceId: `manual-${Date.now()}`,
        payload: { priority: "URGENT" },
      }),
    });
    await loadRules();
  }

  return (
    <section className="space-y-6">
      <form
        onSubmit={handleCreate}
        className="rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] p-5 space-y-4"
      >
        <div className="flex items-center gap-2 text-forest dark:text-sage">
          <Workflow className="h-4 w-4" />
          <h2 className="font-heading text-base font-semibold">
            Create Workflow Rule (Trigger → Condition → Action)
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Rule name (e.g. Escalate Urgent)"
            className="rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] px-3.5 py-2 text-sm"
          />
          <select
            value={trigger}
            onChange={(e) => setTrigger(e.target.value)}
            className="rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] px-3 py-2 text-xs"
          >
            {TRIGGERS.map((t) => (
              <option key={t} value={t}>
                When: {t.replace(/_/g, " ")}
              </option>
            ))}
          </select>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] px-3 py-2 text-xs"
          >
            <option value="ALL">If: Any Priority</option>
            <option value="URGENT">If: Priority = URGENT</option>
            <option value="HIGH">If: Priority = HIGH</option>
          </select>
          <select
            value={action}
            onChange={(e) => setAction(e.target.value)}
            className="rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] px-3 py-2 text-xs"
          >
            {ACTIONS.map((a) => (
              <option key={a} value={a}>
                Then: {a.replace(/_/g, " ")}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-xl bg-forest hover:bg-forest-deep text-white px-4 py-2 text-xs font-medium"
        >
          <Plus className="h-4 w-4" /> Save Automation Rule
        </button>
      </form>

      <div className="space-y-3">
        {rules.map((rule) => (
          <div
            key={rule.id}
            className="rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] p-4 flex flex-wrap items-center justify-between gap-4"
          >
            <div>
              <div className="flex items-center gap-2">
                <p className="font-heading text-sm font-semibold">{rule.name}</p>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    rule.enabled
                      ? "bg-mint text-forest"
                      : "bg-[var(--fb-surface-alt)] text-[var(--fb-text-muted)]"
                  }`}
                >
                  {rule.enabled ? "ACTIVE" : "PAUSED"}
                </span>
              </div>
              <p className="mt-1 text-xs text-[var(--fb-text-muted)]">
                {rule.trigger.replace(/_/g, " ")} → {rule.action.replace(/_/g, " ")}
                {rule.executions[0] &&
                  ` · Last run: ${rule.executions[0].status}`}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => runTestDispatch(rule)}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--fb-border)] px-2.5 py-1.5 text-xs hover:bg-[var(--fb-surface-alt)]"
              >
                <Play className="h-3 w-3" /> Test
              </button>
              <button
                type="button"
                onClick={() => toggleRule(rule)}
                className="p-1.5 rounded-lg border border-[var(--fb-border)] hover:bg-[var(--fb-surface-alt)]"
                aria-label="Toggle automation"
              >
                <Power className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => deleteRule(rule.id)}
                className="p-1.5 rounded-lg text-[var(--fb-text-muted)] hover:text-red-600"
                aria-label="Delete automation"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
