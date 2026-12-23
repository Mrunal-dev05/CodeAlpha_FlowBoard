"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, RefreshCw, ShieldAlert } from "lucide-react";
import { apiFetch } from "@/lib/api-client";

interface RiskReport {
  riskLevel: "HEALTHY" | "NEEDS_ATTENTION" | "AT_RISK" | "CRITICAL";
  score: number;
  metrics: {
    totalTasks: number;
    completedTasks: number;
    completionRate: number;
    overdueTasks: number;
    blockedTasks: number;
    unassignedHighPriority: number;
  };
  reasons: Array<{
    code: string;
    severity: "info" | "warning" | "critical";
    message: string;
  }>;
}

const BADGE_STYLE: Record<RiskReport["riskLevel"], string> = {
  HEALTHY: "bg-mint text-forest dark:bg-forest/50 dark:text-mint",
  NEEDS_ATTENTION: "bg-[#EFEDE3] text-[#8C735D]",
  AT_RISK: "bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200",
  CRITICAL: "bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-200",
};

export function RiskIntelligenceCard({
  workspaceId,
  projectId,
}: {
  workspaceId: string;
  projectId: string | null;
}) {
  const [report, setReport] = useState<RiskReport | null>(null);
  const [loading, setLoading] = useState(false);

  async function refresh() {
    if (!workspaceId || !projectId) return;
    setLoading(true);
    try {
      const res = await apiFetch<{ report: RiskReport }>(
        `/api/workspaces/${workspaceId}/ai/projects/${projectId}/risk`
      );
      setReport(res.report);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh().catch(() => {});
  }, [workspaceId, projectId]);

  if (!projectId || !report) return null;

  return (
    <section className="rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {report.riskLevel === "HEALTHY" ? (
            <CheckCircle2 className="h-4 w-4 text-forest dark:text-sage" />
          ) : report.riskLevel === "CRITICAL" ? (
            <ShieldAlert className="h-4 w-4 text-red-600" />
          ) : (
            <AlertTriangle className="h-4 w-4 text-[#8C735D]" />
          )}
          <h3 className="font-heading text-sm font-semibold">
            Delivery Risk Intelligence
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${BADGE_STYLE[report.riskLevel]}`}
          >
            {report.riskLevel.replace(/_/g, " ")} · {report.score}/100
          </span>
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className="p-1 rounded-lg hover:bg-[var(--fb-surface-alt)] text-[var(--fb-text-muted)]"
            aria-label="Recalculate risk"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      <ul className="space-y-1.5 text-xs text-[var(--fb-text-muted)]">
        {report.reasons.map((r, idx) => (
          <li key={`${r.code}-${idx}`} className="flex items-start gap-2">
            <span className="mt-1 h-1.5 w-1.5 rounded-full bg-forest dark:bg-sage shrink-0" />
            <span>{r.message}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
