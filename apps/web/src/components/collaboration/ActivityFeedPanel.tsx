"use client";

import React, { useEffect, useState } from "react";
import { Activity } from "lucide-react";
import { apiFetch } from "@/lib/api-client";

interface ActivityRow {
  id: string;
  action: string;
  resourceType: string;
  createdAt: string;
  actor: { id: string; name: string };
}

export function ActivityFeedPanel({ workspaceId }: { workspaceId: string }) {
  const [rows, setRows] = useState<ActivityRow[]>([]);

  useEffect(() => {
    if (!workspaceId) return;
    apiFetch<{ activities: ActivityRow[] }>(
      `/api/workspaces/${workspaceId}/activity?limit=15`
    )
      .then((res) => setRows(res.activities))
      .catch(() => {});
  }, [workspaceId]);

  return (
    <section className="rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] p-4 space-y-3">
      <h3 className="font-heading text-sm font-semibold flex items-center gap-2">
        <Activity className="h-4 w-4 text-forest dark:text-sage" />
        Recent Workspace Activity
      </h3>
      {rows.length === 0 ? (
        <p className="text-xs text-[var(--fb-text-muted)]">No activity recorded yet.</p>
      ) : (
        <ul className="space-y-2.5 text-xs">
          {rows.map((row) => (
            <li key={row.id} className="flex items-start justify-between gap-2">
              <span>
                <strong>{row.actor.name}</strong>{" "}
                <span className="text-[var(--fb-text-muted)]">
                  {row.action.toLowerCase().replace(/_/g, " ")} ({row.resourceType})
                </span>
              </span>
              <time className="shrink-0 text-[11px] text-[var(--fb-text-muted)]">
                {new Date(row.createdAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
