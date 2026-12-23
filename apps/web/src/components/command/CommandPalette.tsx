"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Calendar, Columns3, GanttChart, List, Moon, Plus, Search, Sun } from "lucide-react";
import type { ProjectSummary, TaskItem, WorkspaceViewMode } from "@/types/project";

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  projects: ProjectSummary[];
  tasks: TaskItem[];
  onSelectProject: (projectId: string) => void;
  onSelectTask: (task: TaskItem) => void;
  onChangeView: (view: WorkspaceViewMode) => void;
  onNewTask: () => void;
  onToggleTheme: () => void;
  theme: "light" | "dark";
}

export function CommandPalette({
  open,
  onClose,
  projects,
  tasks,
  onSelectProject,
  onSelectTask,
  onChangeView,
  onNewTask,
  onToggleTheme,
  theme,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && open) {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const q = query.trim().toLowerCase();

  const matchedProjects = useMemo(
    () =>
      projects
        .filter((p) => !q || p.name.toLowerCase().includes(q))
        .slice(0, 5),
    [projects, q]
  );

  const matchedTasks = useMemo(
    () =>
      tasks
        .filter(
          (t) =>
            !q ||
            t.title.toLowerCase().includes(q) ||
            t.status.toLowerCase().includes(q)
        )
        .slice(0, 6),
    [tasks, q]
  );

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 pt-[12vh] px-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-[var(--fb-border)] px-4 py-3">
          <Search className="h-4 w-4 text-[var(--fb-text-muted)]" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tasks, projects, or jump to a view..."
            className="flex-1 bg-transparent text-sm focus:outline-none"
          />
          <kbd className="rounded bg-[var(--fb-surface-alt)] px-1.5 py-0.5 text-[11px] text-[var(--fb-text-muted)]">
            ESC
          </kbd>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-3">
          <div>
            <p className="px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider text-[var(--fb-text-muted)]">
              Quick Actions
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onNewTask();
              }}
              className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm hover:bg-[var(--fb-surface-alt)]"
            >
              <Plus className="h-4 w-4 text-forest dark:text-sage" /> Create new task
            </button>
            <div className="grid grid-cols-2 gap-1 mt-1">
              {(
                [
                  ["kanban", "Kanban Board", Columns3],
                  ["list", "List View", List],
                  ["calendar", "Calendar View", Calendar],
                  ["timeline", "Timeline / Gantt", GanttChart],
                ] as const
              ).map(([mode, label, Icon]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    onChangeView(mode);
                    onClose();
                  }}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs hover:bg-[var(--fb-surface-alt)]"
                >
                  <Icon className="h-3.5 w-3.5 text-[var(--fb-text-muted)]" />
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                onToggleTheme();
                onClose();
              }}
              className="mt-1 w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm hover:bg-[var(--fb-surface-alt)]"
            >
              {theme === "light" ? (
                <Moon className="h-4 w-4 text-[var(--fb-text-muted)]" />
              ) : (
                <Sun className="h-4 w-4 text-[var(--fb-text-muted)]" />
              )}
              Switch to {theme === "light" ? "Dark" : "Light"} theme
            </button>
          </div>

          {matchedProjects.length > 0 && (
            <div>
              <p className="px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider text-[var(--fb-text-muted)]">
                Projects
              </p>
              {matchedProjects.map((project) => (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => {
                    onSelectProject(project.id);
                    onClose();
                  }}
                  className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm hover:bg-[var(--fb-surface-alt)]"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: project.color }}
                  />
                  {project.name}
                </button>
              ))}
            </div>
          )}

          {matchedTasks.length > 0 && (
            <div>
              <p className="px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider text-[var(--fb-text-muted)]">
                Tasks
              </p>
              {matchedTasks.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => {
                    onSelectTask(task);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-sm hover:bg-[var(--fb-surface-alt)]"
                >
                  <span className="truncate">{task.title}</span>
                  <span className="text-xs text-[var(--fb-text-muted)]">
                    {task.status}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
