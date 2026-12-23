"use client";

import React, { useEffect, useState } from "react";
import { BarChart3 } from "lucide-react";
import { apiFetch } from "@/lib/api-client";

interface AnalyticsData {
  totals: {
    totalTasks: number;
    completedTasks: number;
    inProgressTasks: number;
    overdueTasks: number;
    completionRate: number;
  };
  byStatus: Array<{ status: string; count: number }>;
  byPriority: Array<{ priority: string; count: number }>;
  workload: Array<{
    memberId: string;
    name: string;
    activeTasks: number;
    completedTasks: number;
  }>;
  burndown: Array<{ date: string; remaining: number; completed: number }>;
}

export function AnalyticsDashboard({ workspaceId }: { workspaceId: string }) {
  const [data, setData] = useState<AnalyticsData | null>(null);

  useEffect(() => {
    if (!workspaceId) return;
    apiFetch<{ analytics: AnalyticsData }>(
      `/api/workspaces/${workspaceId}/analytics?days=14`
    )
      .then((res) => setData(res.analytics))
      .catch(() => {});
  }, [workspaceId]);

  if (!data) {
    return (
      <div className="rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] p-8 text-sm text-[var(--fb-text-muted)]">
        Loading live workspace analytics...
      </div>
    );
  }

  const maxStatus = Math.max(1, ...data.byStatus.map((s) => s.count));
  const maxRemaining = Math.max(1, ...data.burndown.map((b) => b.remaining));

  const burndownPoints = data.burndown
    .map((pt, idx) => {
      const x = (idx / Math.max(1, data.burndown.length - 1)) * 100;
      const y = 90 - (pt.remaining / maxRemaining) * 75;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <section className="space-y-6">
      <div className="flex items-center gap-2 text-forest dark:text-sage">
        <BarChart3 className="h-5 w-5" />
        <h2 className="font-heading text-xl font-semibold">
          Workspace Delivery Analytics
        </h2>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total Tasks", value: data.totals.totalTasks },
          { label: "Completion Rate", value: `${data.totals.completionRate}%` },
          { label: "In Progress", value: data.totals.inProgressTasks },
          { label: "Overdue", value: data.totals.overdueTasks },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] p-5"
          >
            <p className="text-xs text-[var(--fb-text-muted)]">{kpi.label}</p>
            <p className="mt-2 font-heading text-3xl font-semibold text-forest dark:text-mint">
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] p-5 space-y-3">
          <h3 className="font-heading text-sm font-semibold">14-Day Burndown</h3>
          <svg viewBox="0 0 100 100" className="w-full h-40 overflow-visible">
            <polyline
              fill="none"
              stroke="#244B3B"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={burndownPoints}
            />
          </svg>
          <div className="flex justify-between text-[11px] text-[var(--fb-text-muted)]">
            <span>{data.burndown[0]?.date}</span>
            <span>{data.burndown[data.burndown.length - 1]?.date}</span>
          </div>
        </div>

        <div className="rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] p-5 space-y-3">
          <h3 className="font-heading text-sm font-semibold">Status Breakdown</h3>
          <div className="space-y-2.5">
            {data.byStatus.map((row) => (
              <div key={row.status} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span>{row.status}</span>
                  <span className="font-medium">{row.count}</span>
                </div>
                <div className="h-2 rounded-full bg-[var(--fb-surface-alt)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#628F85]"
                    style={{ width: `${Math.round((row.count / maxStatus) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] p-5 space-y-3">
        <h3 className="font-heading text-sm font-semibold">Team Workload</h3>
        <div className="divide-y divide-[var(--fb-border)] text-sm">
          {data.workload.map((member) => (
            <div
              key={member.memberId}
              className="flex items-center justify-between py-2.5"
            >
              <span className="font-medium">{member.name}</span>
              <span className="text-xs text-[var(--fb-text-muted)]">
                {member.activeTasks} active · {member.completedTasks} done
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
