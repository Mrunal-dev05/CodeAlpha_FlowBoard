"use client";

import React, { useState } from "react";
import {
  Check,
  FileText,
  ListTree,
  MessageSquareText,
  Sparkles,
  Trash2,
} from "lucide-react";
import { ApiError, apiFetch } from "@/lib/api-client";

interface ProposedTask {
  title: string;
  description: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  estimatedMinutes?: number | null;
  suggestedSubtasks: string[];
}

interface AIAssistantPanelProps {
  workspaceId: string;
  projectId: string | null;
  onTasksApproved?: () => void;
}

type TabMode = "chat" | "breakdown" | "notes" | "report";

export function AIAssistantPanel({
  workspaceId,
  projectId,
  onTasksApproved,
}: AIAssistantPanelProps) {
  const [tab, setTab] = useState<TabMode>("chat");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Chat state
  const [chatPrompt, setChatPrompt] = useState("");
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [messages, setMessages] = useState<
    Array<{ role: "user" | "assistant"; text: string; references?: string[] }>
  >([]);

  // Proposals state (shared by Breakdown & Meeting Notes)
  const [goalInput, setGoalInput] = useState("");
  const [notesInput, setNotesInput] = useState("");
  const [proposals, setProposals] = useState<ProposedTask[]>([]);
  const [approvedMsg, setApprovedMsg] = useState<string | null>(null);

  // Weekly report state
  const [reportMarkdown, setReportMarkdown] = useState<string | null>(null);

  async function handleSendChat(e: React.FormEvent) {
    e.preventDefault();
    if (!chatPrompt.trim()) return;
    setError(null);
    setBusy(true);
    const userText = chatPrompt.trim();
    setChatPrompt("");
    setMessages((prev) => [...prev, { role: "user", text: userText }]);

    try {
      const res = await apiFetch<{
        conversationId: string;
        reply: string;
        references: string[];
      }>(`/api/workspaces/${workspaceId}/ai/chat`, {
        method: "POST",
        body: JSON.stringify({
          conversationId,
          projectId: projectId || undefined,
          message: userText,
        }),
      });
      setConversationId(res.conversationId);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: res.reply, references: res.references },
      ]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "AI chat failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateProposals(mode: "breakdown" | "notes") {
    if (!projectId) {
      setError("Select a project first.");
      return;
    }
    setError(null);
    setApprovedMsg(null);
    setBusy(true);
    try {
      const endpoint =
        mode === "breakdown"
          ? `/api/workspaces/${workspaceId}/ai/task-breakdown`
          : `/api/workspaces/${workspaceId}/ai/meeting-notes`;
      const payload =
        mode === "breakdown"
          ? { projectId, goal: goalInput }
          : { projectId, notes: notesInput };

      const res = await apiFetch<{ proposedTasks: ProposedTask[] }>(endpoint, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setProposals(res.proposedTasks);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Generation failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleApproveProposals() {
    if (!projectId || proposals.length === 0) return;
    setError(null);
    setBusy(true);
    try {
      await apiFetch(`/api/workspaces/${workspaceId}/ai/approve-tasks`, {
        method: "POST",
        body: JSON.stringify({ projectId, tasks: proposals }),
      });
      setApprovedMsg(`Added ${proposals.length} approved task(s) to Backlog.`);
      setProposals([]);
      onTasksApproved?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Approval failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateReport() {
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<{ markdown: string }>(
        `/api/workspaces/${workspaceId}/ai/weekly-report`,
        {
          method: "POST",
          body: JSON.stringify({ projectId: projectId || undefined, daysLookback: 7 }),
        }
      );
      setReportMarkdown(res.markdown);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Report generation failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-forest dark:text-sage">
          <Sparkles className="h-4 w-4" />
          <h2 className="font-heading text-base font-semibold">
            Flowboard Intelligence
          </h2>
        </div>

        <div className="inline-flex rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] p-1 text-xs">
          {(
            [
              ["chat", "Ask PM", MessageSquareText],
              ["breakdown", "Breakdown", ListTree],
              ["notes", "Meeting Notes", FileText],
              ["report", "Weekly Report", FileText],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-medium ${
                tab === id
                  ? "bg-forest text-white"
                  : "text-[var(--fb-text-muted)] hover:text-[var(--fb-text)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
          {error}
        </div>
      )}
      {approvedMsg && (
        <div className="rounded-xl bg-mint/60 px-4 py-2.5 text-xs text-forest">
          {approvedMsg}
        </div>
      )}

      {tab === "chat" && (
        <div className="space-y-3">
          <div className="max-h-60 overflow-y-auto space-y-2.5">
            {messages.length === 0 && (
              <p className="text-xs text-[var(--fb-text-muted)]">
                Ask about overdue tasks, workload bottlenecks, or milestone readiness. Responses cite real workspace tasks.
              </p>
            )}
            {messages.map((m, i) => (
              <div
                key={i}
                className={`rounded-xl px-3.5 py-2.5 text-sm ${
                  m.role === "user"
                    ? "bg-forest text-white ml-8"
                    : "bg-[var(--fb-bg)] border border-[var(--fb-border)] mr-8"
                }`}
              >
                <p className="whitespace-pre-wrap">{m.text}</p>
                {m.references && m.references.length > 0 && (
                  <p className="mt-1.5 text-[11px] text-teal">
                    Grounded in {m.references.length} workspace task(s)
                  </p>
                )}
              </div>
            ))}
          </div>
          <form onSubmit={handleSendChat} className="flex gap-2">
            <input
              type="text"
              value={chatPrompt}
              onChange={(e) => setChatPrompt(e.target.value)}
              placeholder="Which tasks are blocking our upcoming milestone?"
              className="flex-1 rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] px-3.5 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-forest text-white px-4 py-2 text-xs font-medium disabled:opacity-60"
            >
              {busy ? "Thinking..." : "Ask"}
            </button>
          </form>
        </div>
      )}

      {(tab === "breakdown" || tab === "notes") && (
        <div className="space-y-3">
          <textarea
            rows={3}
            value={tab === "breakdown" ? goalInput : notesInput}
            onChange={(e) =>
              tab === "breakdown"
                ? setGoalInput(e.target.value)
                : setNotesInput(e.target.value)
            }
            placeholder={
              tab === "breakdown"
                ? "Describe a feature or milestone to decompose into actionable tasks..."
                : "Paste raw meeting notes or standup transcript to extract tasks..."
            }
            className="w-full rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] p-3 text-sm"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => handleGenerateProposals(tab)}
            className="rounded-xl bg-forest text-white px-4 py-2 text-xs font-medium disabled:opacity-60"
          >
            {busy ? "Analyzing with Gemini..." : "Generate Task Proposals"}
          </button>

          {proposals.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-[var(--fb-border)]">
              <p className="text-xs font-medium text-[var(--fb-text-muted)]">
                Review & edit before adding to project:
              </p>
              {proposals.map((p, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-2 rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] p-2.5"
                >
                  <input
                    type="text"
                    value={p.title}
                    onChange={(e) =>
                      setProposals(
                        proposals.map((item, i) =>
                          i === idx ? { ...item, title: e.target.value } : item
                        )
                      )
                    }
                    className="flex-1 bg-transparent text-sm font-medium focus:outline-none"
                  />
                  <span className="text-[11px] font-medium text-teal">
                    {p.priority}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setProposals(proposals.filter((_, i) => i !== idx))
                    }
                    className="p-1 text-[var(--fb-text-muted)] hover:text-red-600"
                    aria-label="Remove proposal"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                disabled={busy}
                onClick={handleApproveProposals}
                className="inline-flex items-center gap-1.5 rounded-xl bg-forest text-white px-4 py-2 text-xs font-medium"
              >
                <Check className="h-3.5 w-3.5" /> Approve & Add {proposals.length} Task(s)
              </button>
            </div>
          )}
        </div>
      )}

      {tab === "report" && (
        <div className="space-y-3">
          <button
            type="button"
            disabled={busy}
            onClick={handleGenerateReport}
            className="rounded-xl bg-forest text-white px-4 py-2 text-xs font-medium disabled:opacity-60"
          >
            {busy ? "Compiling report..." : "Generate Weekly Executive Report"}
          </button>
          {reportMarkdown && (
            <pre className="whitespace-pre-wrap rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] p-4 text-xs leading-relaxed">
              {reportMarkdown}
            </pre>
          )}
        </div>
      )}
    </section>
  );
}
