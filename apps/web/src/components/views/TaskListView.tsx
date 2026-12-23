"use client";

import React from "react";
import type { TaskItem } from "@/types/project";

interface TaskListViewProps {
  statuses: string[];
  tasks: TaskItem[];
  onSelectTask: (task: TaskItem) => void;
  onStatusChange: (task: TaskItem, status: string) => void;
}

export function TaskListView({
  statuses,
  tasks,
  onSelectTask,
  onStatusChange,
}: TaskListViewProps) {
  if (tasks.length === 0) {
    return (
      <div className="rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] p-10 text-center text-sm text-[var(--fb-text-muted)]">
        No tasks match the active filter.
      </div>
    );
  }

  return (
    <div className="rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-[var(--fb-border)] bg-[var(--fb-surface-alt)]/60 text-xs text-[var(--fb-text-muted)]">
          <tr>
            <th className="py-3 px-4 font-medium">Task</th>
            <th className="py-3 px-4 font-medium">Status</th>
            <th className="py-3 px-4 font-medium">Priority</th>
            <th className="py-3 px-4 font-medium">Milestone</th>
            <th className="py-3 px-4 font-medium">Due Date</th>
            <th className="py-3 px-4 font-medium">Logged</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--fb-border)]">
          {tasks.map((task) => {
            const totalMinutes = task.timeEntries.reduce((s, e) => s + e.minutes, 0);
            return (
              <tr
                key={task.id}
                className="hover:bg-[var(--fb-surface-alt)]/50 transition-colors"
              >
                <td className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => onSelectTask(task)}
                    className="font-medium text-left hover:text-forest dark:hover:text-sage"
                  >
                    {task.title}
                  </button>
                  {task.subtasks.length > 0 && (
                    <span className="ml-2 text-xs text-[var(--fb-text-muted)]">
                      ({task.subtasks.filter((s) => s.completed).length}/
                      {task.subtasks.length})
                    </span>
                  )}
                </td>
                <td className="py-3 px-4">
                  <select
                    value={task.status}
                    onChange={(e) => onStatusChange(task, e.target.value)}
                    className="rounded-lg border border-[var(--fb-border)] bg-[var(--fb-bg)] px-2.5 py-1 text-xs"
                  >
                    {statuses.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="py-3 px-4 text-xs font-medium">{task.priority}</td>
                <td className="py-3 px-4 text-xs text-[var(--fb-text-muted)]">
                  {task.milestone?.title || "—"}
                </td>
                <td className="py-3 px-4 text-xs text-[var(--fb-text-muted)]">
                  {task.dueDate
                    ? new Date(task.dueDate).toLocaleDateString()
                    : "No date"}
                </td>
                <td className="py-3 px-4 text-xs text-[var(--fb-text-muted)]">
                  {totalMinutes > 0 ? `${totalMinutes}m` : "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
