"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckSquare, Clock, Plus, X } from "lucide-react";
import { ApiError, apiFetch, apiRequest } from "@/lib/api-client";
import type { TaskItem, TaskPriority } from "@/types/project";
import { TaskCommentsSection } from "@/components/collaboration/TaskCommentsSection";

interface TaskDetailDrawerProps {
  workspaceId: string;
  task: TaskItem | null;
  statuses: string[];
  onClose: () => void;
  onTaskUpdated: (task: TaskItem) => void;
}

export function TaskDetailDrawer({
  workspaceId,
  task,
  statuses,
  onClose,
  onTaskUpdated,
}: TaskDetailDrawerProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("Backlog");
  const [priority, setPriority] = useState<TaskPriority>("MEDIUM");
  const [dueDate, setDueDate] = useState("");
  const [newSubtask, setNewSubtask] = useState("");
  const [logMinutes, setLogMinutes] = useState("30");
  const [conflictTask, setConflictTask] = useState<TaskItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!task) return;
    setTitle(task.title);
    setDescription(task.description);
    setStatus(task.status);
    setPriority(task.priority);
    setDueDate(task.dueDate ? task.dueDate.slice(0, 10) : "");
    setConflictTask(null);
    setError(null);
  }, [task]);

  if (!task) return null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!task) return;
    setSaving(true);
    setError(null);
    setConflictTask(null);

    try {
      const res = await apiRequest(
        `/api/workspaces/${workspaceId}/tasks/${task.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            expectedVersion: task.version,
            title,
            description,
            status,
            priority,
            dueDate: dueDate ? new Date(`${dueDate}T12:00:00Z`).toISOString() : null,
          }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (res.status === 409 && data.serverTask) {
        setConflictTask(data.serverTask as TaskItem);
        setError(data.error || "This task changed in another session.");
        return;
      }
      if (!res.ok) {
        throw new ApiError(data.error || "Update failed", res.status, data.details);
      }
      onTaskUpdated(data.task as TaskItem);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save task");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddSubtask() {
    if (!task || !newSubtask.trim()) return;
    try {
      const res = await apiFetch<{ subtask: TaskItem["subtasks"][number] }>(
        `/api/workspaces/${workspaceId}/tasks/${task.id}/subtasks`,
        {
          method: "POST",
          body: JSON.stringify({ title: newSubtask.trim() }),
        }
      );
      setNewSubtask("");
      onTaskUpdated({ ...task, subtasks: [...task.subtasks, res.subtask] });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add subtask");
    }
  }

  async function handleToggleSubtask(subtaskId: string, completed: boolean) {
    if (!task) return;
    setError(null);
    try {
      await apiFetch(
        `/api/workspaces/${workspaceId}/tasks/${task.id}/subtasks/${subtaskId}`,
        { method: "PATCH", body: JSON.stringify({ completed }) }
      );
      onTaskUpdated({
        ...task,
        subtasks: task.subtasks.map((s) => s.id === subtaskId ? { ...s, completed } : s),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update subtask.");
    }
  }

  async function handleLogTime() {
    if (!task) return;
    const minutes = Number(logMinutes);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
      setError("Enter a whole number of minutes between 1 and 1,440.");
      return;
    }
    setError(null);
    try {
      const res = await apiFetch<{ timeEntry: TaskItem["timeEntries"][number] }>(
        `/api/workspaces/${workspaceId}/tasks/${task.id}/time-entries`,
        { method: "POST", body: JSON.stringify({ minutes }) }
      );
      onTaskUpdated({ ...task, timeEntries: [res.timeEntry, ...task.timeEntries] });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not log time.");
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-black/30 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-lg h-full overflow-y-auto border-l border-[var(--fb-border)] bg-[var(--fb-surface)] p-6 shadow-2xl space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-mono text-[var(--fb-text-muted)]">
            v{task.version} · OCC Protected
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[var(--fb-surface-alt)]"
            aria-label="Close task drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {conflictTask && (
          <div className="rounded-xl border border-[#8C735D] bg-[#8C735D]/10 p-4 text-sm space-y-2">
            <div className="flex items-center gap-2 font-medium text-[#8C735D]">
              <AlertTriangle className="h-4 w-4" />
              Concurrent Edit Conflict (409)
            </div>
            <p className="text-xs text-[var(--fb-text-muted)]">{error}</p>
            <button
              type="button"
              onClick={() => onTaskUpdated(conflictTask)}
              className="rounded-lg bg-forest text-white px-3 py-1.5 text-xs font-medium"
            >
              Load latest version (v{conflictTask.version})
            </button>
          </div>
        )}

        {error && !conflictTask && (
          <div className="rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full font-heading text-lg font-semibold rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] px-3.5 py-2"
          />

          <div className="grid grid-cols-3 gap-2.5">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] px-3 py-2 text-xs"
            >
              {statuses.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] px-3 py-2 text-xs"
            >
              <option value="LOW">LOW</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="HIGH">HIGH</option>
              <option value="URGENT">URGENT</option>
            </select>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] px-2.5 py-2 text-xs"
            />
          </div>

          <textarea
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add context, acceptance criteria, or notes..."
            className="w-full rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] p-3 text-sm"
          />

          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-forest hover:bg-forest-deep text-white px-4 py-2 text-sm font-medium disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save changes"}
          </button>
        </form>

        <section className="space-y-2.5 border-t border-[var(--fb-border)] pt-4">
          <h3 className="font-heading text-sm font-semibold flex items-center gap-2">
            <CheckSquare className="h-4 w-4 text-forest dark:text-sage" />
            Subtasks ({task.subtasks.filter((s) => s.completed).length}/
            {task.subtasks.length})
          </h3>
          <div className="space-y-1.5">
            {task.subtasks.map((st) => (
              <label
                key={st.id}
                className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-[var(--fb-surface-alt)] text-sm cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={st.completed}
                  onChange={(e) => handleToggleSubtask(st.id, e.target.checked)}
                />
                <span className={st.completed ? "line-through opacity-60" : ""}>
                  {st.title}
                </span>
              </label>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newSubtask}
              onChange={(e) => setNewSubtask(e.target.value)}
              placeholder="Add a subtask..."
              className="flex-1 rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] px-3 py-1.5 text-sm"
            />
            <button
              type="button"
              onClick={handleAddSubtask}
              className="rounded-xl border border-forest text-forest dark:text-sage px-3 py-1.5 text-xs font-medium"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </section>

        <section className="space-y-2.5 border-t border-[var(--fb-border)] pt-4">
          <h3 className="font-heading text-sm font-semibold flex items-center gap-2">
            <Clock className="h-4 w-4 text-forest dark:text-sage" />
            Time Tracking (
            {task.timeEntries.reduce((sum, e) => sum + e.minutes, 0)}m logged)
          </h3>
          <div className="flex gap-2">
            <input
              type="number"
              min={1}
              max={1440}
              value={logMinutes}
              onChange={(e) => setLogMinutes(e.target.value)}
              className="w-24 rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] px-3 py-1.5 text-sm"
            />
            <button
              type="button"
              onClick={handleLogTime}
              className="rounded-xl bg-[var(--fb-surface-alt)] hover:bg-mint/60 px-3.5 py-1.5 text-xs font-medium"
            >
              Log minutes
            </button>
          </div>
        </section>
        <TaskCommentsSection workspaceId={workspaceId} taskId={task.id} />
      </aside>
    </div>
  );
}
