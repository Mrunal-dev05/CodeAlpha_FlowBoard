"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Calendar,
  Columns3,
  GanttChart,
  List,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
} from "lucide-react";
import { apiFetch, apiRequest } from "@/lib/api-client";
import { useTheme } from "@/components/theme/ThemeProvider";
import {
  WorkspaceSwitcher,
  type WorkspaceSummary,
} from "@/components/workspace/WorkspaceSwitcher";
import { KanbanBoardView } from "@/components/views/KanbanBoardView";
import { TaskListView } from "@/components/views/TaskListView";
import { CalendarView } from "@/components/views/CalendarView";
import { TimelineGanttView } from "@/components/views/TimelineGanttView";
import { TaskDetailDrawer } from "@/components/tasks/TaskDetailDrawer";
import { CommandPalette } from "@/components/command/CommandPalette";
import { PresenceBar } from "@/components/collaboration/PresenceBar";
import { NotificationCenter } from "@/components/collaboration/NotificationCenter";
import { useWorkspaceSocket, type IncomingNotification } from "@/hooks/useWorkspaceSocket";
import type {
  ProjectSummary,
  TaskItem,
  WorkspaceViewMode,
} from "@/types/project";

type SavedFilter = "ALL" | "HIGH_PRIORITY" | "OVERDUE" | "BLOCKED";

export default function WorkspaceDashboardPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();

  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [workspaceId, setWorkspaceId] = useState<string>("");
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [viewMode, setViewMode] = useState<WorkspaceViewMode>("kanban");
  const [savedFilter, setSavedFilter] = useState<SavedFilter>("ALL");
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [liveNotif, setLiveNotif] = useState<IncomingNotification | null>(null);
  const { connected, onlineUsers } = useWorkspaceSocket({
    workspaceId: workspaceId || null,
    onNotification: setLiveNotif,
  });

  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskStatus, setNewTaskStatus] = useState("Backlog");
  const [showNewTaskForm, setShowNewTaskForm] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);

  // Global Cmd/Ctrl+K shortcut
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const loadWorkspaceData = useCallback(async () => {
    setPageError(null);
    const me = await apiFetch<{ workspaces: WorkspaceSummary[] }>("/api/auth/me");
    setWorkspaces(me.workspaces);
    const current = me.workspaces.find((w) => w.slug === params.slug);
    if (!current) {
      router.replace("/onboarding");
      return;
    }
    setWorkspaceId(current.id);

    const [projRes, taskRes] = await Promise.all([
      apiFetch<{ projects: ProjectSummary[] }>(
        `/api/workspaces/${current.id}/projects`
      ),
      apiFetch<{ tasks: TaskItem[] }>(`/api/workspaces/${current.id}/tasks`),
    ]);
    setProjects(projRes.projects);
    setTasks(taskRes.tasks);
    if (!projRes.projects.some((project) => project.id === activeProjectId)) {
      setActiveProjectId(projRes.projects[0]?.id ?? null);
    }
  }, [params.slug, router, activeProjectId]);

  useEffect(() => {
    let cancelled = false;
    loadWorkspaceData().catch((err) => {
      if (!cancelled) {
        setPageError(err instanceof Error ? err.message : "Could not load this workspace.");
      }
    });
    return () => { cancelled = true; };
  }, [loadWorkspaceData]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || null,
    [projects, activeProjectId]
  );

  const statuses = useMemo(
    () =>
      activeProject?.customStatuses?.length
        ? activeProject.customStatuses
        : ["Backlog", "In Progress", "In Review", "Done"],
    [activeProject]
  );

  const filteredTasks = useMemo(() => {
    const now = Date.now();
    return tasks.filter((t) => {
      if (activeProjectId && t.projectId !== activeProjectId) return false;
      if (savedFilter === "HIGH_PRIORITY") {
        return t.priority === "HIGH" || t.priority === "URGENT";
      }
      if (savedFilter === "OVERDUE") {
        return Boolean(
          t.dueDate && new Date(t.dueDate).getTime() < now && t.status !== "Done"
        );
      }
      if (savedFilter === "BLOCKED") {
        return t.blockedBy.some((b) => b.blocker.status !== "Done");
      }
      return true;
    });
  }, [tasks, activeProjectId, savedFilter]);

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    if (!workspaceId || !activeProjectId || !newTaskTitle.trim()) return;
    setPageError(null);
    try {
      const res = await apiFetch<{ task: TaskItem }>(
        `/api/workspaces/${workspaceId}/tasks`,
        {
          method: "POST",
          body: JSON.stringify({
            projectId: activeProjectId,
            title: newTaskTitle.trim(),
            status: newTaskStatus,
          }),
        }
      );
      setTasks((prev) => [...prev, res.task]);
      setNewTaskTitle("");
      setShowNewTaskForm(false);
    } catch (err) {
      setPageError(err instanceof Error ? err.message : "Could not create task.");
    }
  }

  async function handleMoveTask(
    task: TaskItem,
    targetStatus: string,
    targetPosition: number
  ) {
    if (!workspaceId) return;
    setPageError(null);
    try {
      const res = await apiRequest(
        `/api/workspaces/${workspaceId}/tasks/${task.id}/reorder`,
        {
          method: "POST",
          body: JSON.stringify({
            expectedVersion: task.version,
            status: targetStatus,
            position: targetPosition,
          }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (res.status === 409 && data.serverTask) {
        setTasks((prev) => prev.map((item) => item.id === task.id ? data.serverTask : item));
        setPageError(data.error || "This task changed elsewhere. The latest version has been loaded.");
        return;
      }
      if (!res.ok) throw new Error(data.error || "Could not move task.");
      const freshTask: TaskItem | undefined = data.task;
      if (freshTask) {
        setTasks((prev) => prev.map((item) => item.id === freshTask.id ? freshTask : item));
      }
    } catch (err) {
      setPageError(err instanceof Error ? err.message : "Could not move task.");
    }
  }

  function handleTaskUpdated(updated: TaskItem) {
    setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    setSelectedTask(updated);
  }

  return (
    <div className="min-h-screen flex bg-[var(--fb-bg)]">
      <aside className="w-64 shrink-0 border-r border-[var(--fb-border)] bg-[var(--fb-surface)] p-4 flex flex-col justify-between">
        <div className="space-y-5">
          <WorkspaceSwitcher workspaces={workspaces} activeSlug={params.slug} />

          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="w-full flex items-center justify-between rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] px-3 py-2 text-xs text-[var(--fb-text-muted)] hover:border-forest/50"
          >
            <span className="inline-flex items-center gap-2">
              <Search className="h-3.5 w-3.5" /> Command palette
            </span>
            <kbd className="font-mono text-[10px]">⌘K</kbd>
          </button>

          <div>
            <p className="px-2 mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--fb-text-muted)]">
              Projects
            </p>
            <div className="space-y-1">
              {projects.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActiveProjectId(p.id)}
                  className={`w-full flex items-center justify-between rounded-xl px-2.5 py-2 text-sm transition-colors ${
                    activeProjectId === p.id
                      ? "bg-mint/60 dark:bg-forest/40 text-forest dark:text-mint font-medium"
                      : "hover:bg-[var(--fb-surface-alt)]"
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: p.color }}
                    />
                    <span className="truncate">{p.name}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-4 border-t border-[var(--fb-border)] text-xs">
          <Link
            href={`/workspace/${params.slug}/settings/members`}
            className="inline-flex items-center gap-1.5 text-[var(--fb-text-muted)] hover:text-[var(--fb-text)]"
          >
            <Settings className="h-4 w-4" /> Team & RBAC
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            className="p-1.5 rounded-lg hover:bg-[var(--fb-surface-alt)]"
            aria-label="Toggle theme"
          >
            {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-6 space-y-5 overflow-x-hidden">
        {pageError && (
          <div role="alert" className="flex items-start justify-between gap-3 rounded-xl border border-red-300/60 bg-red-50/80 dark:bg-red-950/30 px-4 py-3 text-sm text-red-700 dark:text-red-300">
            <span>{pageError}</span>
            <button type="button" onClick={() => loadWorkspaceData().catch((err) => setPageError(err instanceof Error ? err.message : "Retry failed."))} className="shrink-0 font-semibold underline">Retry</button>
          </div>
        )}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-heading text-2xl font-semibold">
              {activeProject?.name || "Workspace Overview"}
            </h1>
            <p className="text-xs text-[var(--fb-text-muted)] mt-0.5">
              {filteredTasks.length} synchronized task(s) across 4 views
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <PresenceBar connected={connected} users={onlineUsers} />
            {workspaceId && (
              <NotificationCenter workspaceId={workspaceId} liveIncoming={liveNotif} />
            )}
            <div className="inline-flex rounded-xl border border-[var(--fb-border)] bg-[var(--fb-surface)] p-1">
              {(
                [
                  ["kanban", "Board", Columns3],
                  ["list", "List", List],
                  ["calendar", "Calendar", Calendar],
                  ["timeline", "Timeline", GanttChart],
                ] as const
              ).map(([mode, label, Icon]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    viewMode === mode
                      ? "bg-forest text-white"
                      : "text-[var(--fb-text-muted)] hover:text-[var(--fb-text)]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowNewTaskForm(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-forest hover:bg-forest-deep text-white px-4 py-2 text-xs font-medium"
            >
              <Plus className="h-4 w-4" /> New Task
            </button>
          </div>
        </header>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ["ALL", "All Tasks"],
              ["HIGH_PRIORITY", "High & Urgent"],
              ["OVERDUE", "Overdue"],
              ["BLOCKED", "Blocked"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSavedFilter(key)}
              className={`rounded-full px-3 py-1 text-xs font-medium border transition-colors ${
                savedFilter === key
                  ? "border-forest bg-mint/60 text-forest dark:bg-forest/40 dark:text-mint"
                  : "border-[var(--fb-border)] bg-[var(--fb-surface)] text-[var(--fb-text-muted)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {showNewTaskForm && (
          <form
            onSubmit={handleCreateTask}
            className="rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] p-4 flex flex-wrap gap-3"
          >
            <input
              autoFocus
              type="text"
              required
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="What needs to be accomplished?"
              className="flex-1 min-w-[240px] rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] px-3.5 py-2 text-sm"
            />
            <select
              value={newTaskStatus}
              onChange={(e) => setNewTaskStatus(e.target.value)}
              className="rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] px-3 py-2 text-xs"
            >
              {statuses.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="rounded-xl bg-forest text-white px-4 py-2 text-xs font-medium"
            >
              Add Task
            </button>
            <button
              type="button"
              onClick={() => setShowNewTaskForm(false)}
              className="text-xs text-[var(--fb-text-muted)] px-2"
            >
              Cancel
            </button>
          </form>
        )}

        {viewMode === "kanban" && (
          <KanbanBoardView
            statuses={statuses}
            tasks={filteredTasks}
            onSelectTask={setSelectedTask}
            onMoveTask={handleMoveTask}
            onQuickCreate={(st) => {
              setNewTaskStatus(st);
              setShowNewTaskForm(true);
            }}
          />
        )}
        {viewMode === "list" && (
          <TaskListView
            statuses={statuses}
            tasks={filteredTasks}
            onSelectTask={setSelectedTask}
            onStatusChange={(t, st) => handleMoveTask(t, st, t.position)}
          />
        )}
        {viewMode === "calendar" && (
          <CalendarView tasks={filteredTasks} onSelectTask={setSelectedTask} />
        )}
        {viewMode === "timeline" && (
          <TimelineGanttView
            tasks={filteredTasks}
            onSelectTask={setSelectedTask}
          />
        )}
      </main>

      <TaskDetailDrawer
        workspaceId={workspaceId}
        task={selectedTask}
        statuses={statuses}
        onClose={() => setSelectedTask(null)}
        onTaskUpdated={handleTaskUpdated}
      />

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        projects={projects}
        tasks={tasks}
        onSelectProject={setActiveProjectId}
        onSelectTask={setSelectedTask}
        onChangeView={setViewMode}
        onNewTask={() => setShowNewTaskForm(true)}
        onToggleTheme={toggleTheme}
        theme={theme}
      />
    </div>
  );
}
