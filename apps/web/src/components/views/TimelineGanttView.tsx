"use client";

import React, { useMemo } from "react";
import { computeTimelineSpan } from "@flowboard/shared";
import type { TaskItem } from "@/types/project";

interface TimelineGanttViewProps {
  tasks: TaskItem[];
  onSelectTask: (task: TaskItem) => void;
}

export function TimelineGanttView({
  tasks,
  onSelectTask,
}: TimelineGanttViewProps) {
  const { windowStartMs, windowEndMs, weeks } = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - 7);
    const end = new Date(start.getTime() + 28 * 86400000);

    const headers: string[] = [];
    for (let i = 0; i < 4; i++) {
      const w = new Date(start.getTime() + i * 7 * 86400000);
      headers.push(
        w.toLocaleDateString(undefined, { month: "short", day: "numeric" })
      );
    }
    return {
      windowStartMs: start.getTime(),
      windowEndMs: end.getTime(),
      weeks: headers,
    };
  }, []);

  const scheduled = tasks.filter((t) => t.startDate || t.dueDate);

  return (
    <div className="rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] overflow-hidden">
      <div className="grid grid-cols-[220px_1fr] border-b border-[var(--fb-border)] bg-[var(--fb-surface-alt)]/60 text-xs font-medium text-[var(--fb-text-muted)]">
        <div className="px-4 py-3">Task (4-Week Window)</div>
        <div className="grid grid-cols-4 border-l border-[var(--fb-border)]">
          {weeks.map((w) => (
            <div key={w} className="px-3 py-3 border-r last:border-r-0 border-[var(--fb-border)]">
              Week of {w}
            </div>
          ))}
        </div>
      </div>

      {scheduled.length === 0 ? (
        <div className="p-10 text-center text-sm text-[var(--fb-text-muted)]">
          Add start or due dates to tasks to visualize them on the Timeline.
        </div>
      ) : (
        <div className="divide-y divide-[var(--fb-border)]">
          {scheduled.map((task) => {
            const startMs = task.startDate
              ? new Date(task.startDate).getTime()
              : new Date(task.dueDate!).getTime() - 2 * 86400000;
            const endMs = task.dueDate
              ? new Date(task.dueDate).getTime()
              : startMs + 3 * 86400000;
            const span = computeTimelineSpan(
              windowStartMs,
              windowEndMs,
              startMs,
              endMs
            );

            return (
              <div
                key={task.id}
                className="grid grid-cols-[220px_1fr] items-center hover:bg-[var(--fb-surface-alt)]/40"
              >
                <button
                  type="button"
                  onClick={() => onSelectTask(task)}
                  className="truncate px-4 py-3 text-left text-sm font-medium hover:text-forest"
                >
                  {task.title}
                </button>
                <div className="relative h-10 border-l border-[var(--fb-border)]">
                  {span && (
                    <button
                      type="button"
                      onClick={() => onSelectTask(task)}
                      style={{
                        left: `${span.leftPercent}%`,
                        width: `${span.widthPercent}%`,
                      }}
                      className="absolute top-2 h-6 rounded-lg bg-forest/90 hover:bg-forest text-white px-2 text-[11px] font-medium truncate text-left shadow-sm"
                    >
                      {task.status}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
