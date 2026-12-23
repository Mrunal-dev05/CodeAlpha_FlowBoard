"use client";

import React, { useState } from "react";
import { Calendar, CheckSquare, Clock, Link2, Plus } from "lucide-react";
import type { TaskItem, TaskPriority } from "@/types/project";

interface KanbanBoardViewProps {
  statuses: string[];
  tasks: TaskItem[];
  onSelectTask: (task: TaskItem) => void;
  onMoveTask: (task: TaskItem, targetStatus: string, targetPosition: number) => void;
  onQuickCreate: (status: string) => void;
}

const PRIORITY_STYLES: Record<TaskPriority, string> = {
  URGENT: "bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300",
  HIGH: "bg-[#8C735D]/20 text-[#8C735D] dark:text-[#d8beaa]",
  MEDIUM: "bg-mint text-forest dark:bg-forest/50 dark:text-mint",
  LOW: "bg-[var(--fb-surface-alt)] text-[var(--fb-text-muted)]",
};

export function KanbanBoardView({
  statuses,
  tasks,
  onSelectTask,
  onMoveTask,
  onQuickCreate,
}: KanbanBoardViewProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overStatus, setOverStatus] = useState<string | null>(null);

  function handleDrop(e: React.DragEvent, targetStatus: string) {
    e.preventDefault();
    setOverStatus(null);
    const taskId = e.dataTransfer.getData("text/plain") || draggingId;
    setDraggingId(null);
    if (!taskId) return;

    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;

    const columnTasks = tasks
      .filter((t) => t.status === targetStatus && t.id !== task.id)
      .sort((a, b) => a.position - b.position);
    const lastPos = columnTasks[columnTasks.length - 1]?.position ?? 0;
    onMoveTask(task, targetStatus, lastPos + 1000);
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
      {statuses.map((status) => {
        const colTasks = tasks
          .filter((t) => t.status === status)
          .sort((a, b) => a.position - b.position);

        return (
          <section
            key={status}
            onDragOver={(e) => {
              e.preventDefault();
              setOverStatus(status);
            }}
            onDragLeave={() => setOverStatus(null)}
            onDrop={(e) => handleDrop(e, status)}
            className={`rounded-organic border p-3.5 transition-colors min-h-[360px] ${
              overStatus === status
                ? "border-forest bg-mint/30 dark:bg-forest/20"
                : "border-[var(--fb-border)] bg-[var(--fb-surface-alt)]/60"
            }`}
          >
            <header className="flex items-center justify-between mb-3 px-1">
              <div className="flex items-center gap-2">
                <h3 className="font-heading text-sm font-semibold">{status}</h3>
                <span className="rounded-full bg-[var(--fb-surface)] px-2 py-0.5 text-xs text-[var(--fb-text-muted)] border border-[var(--fb-border)]">
                  {colTasks.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onQuickCreate(status)}
                className="p-1 rounded-lg hover:bg-[var(--fb-surface)] text-[var(--fb-text-muted)] hover:text-forest"
                aria-label={`Add task to ${status}`}
              >
                <Plus className="h-4 w-4" />
              </button>
            </header>

            <div className="space-y-2.5">
              {colTasks.map((task) => {
                const doneSubtasks = task.subtasks.filter((s) => s.completed).length;
                const totalMinutes = task.timeEntries.reduce((sum, e) => sum + e.minutes, 0);
                const isBlocked = task.blockedBy.some((b) => b.blocker.status !== "Done");

                return (
                  <article
                    key={task.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", task.id);
                      setDraggingId(task.id);
                    }}
                    onDragEnd={() => {
                      setDraggingId(null);
                      setOverStatus(null);
                    }}
                    onClick={() => onSelectTask(task)}
                    className={`cursor-pointer rounded-xl border border-[var(--fb-border)] bg-[var(--fb-surface)] p-3.5 shadow-sm hover:border-forest/60 transition-all ${
                      draggingId === task.id ? "opacity-50" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${PRIORITY_STYLES[task.priority]}`}
                      >
                        {task.priority}
                      </span>
                      {isBlocked && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#8C735D]">
                          <Link2 className="h-3 w-3" /> Blocked
                        </span>
                      )}
                    </div>

                    <p className="text-sm font-medium leading-snug text-[var(--fb-text)]">
                      {task.title}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[var(--fb-text-muted)]">
                      {task.dueDate && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          {new Date(task.dueDate).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                      )}
                      {task.subtasks.length > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <CheckSquare className="h-3.5 w-3.5" />
                          {doneSubtasks}/{task.subtasks.length}
                        </span>
                      )}
                      {totalMinutes > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {totalMinutes}m
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}

              {colTasks.length === 0 && (
                <div className="rounded-xl border border-dashed border-[var(--fb-border)] p-5 text-center text-xs text-[var(--fb-text-muted)]">
                  Drop a task here or click + to add one.
                </div>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
