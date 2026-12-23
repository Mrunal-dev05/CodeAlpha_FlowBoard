"use client";

import React, { useCallback, useEffect, useState } from "react";
import { MessageSquare, Paperclip, Reply, Send } from "lucide-react";
import { apiFetch } from "@/lib/api-client";

interface CommentNode {
  id: string;
  body: string;
  createdAt: string;
  author: { id: string; name: string };
  replies?: CommentNode[];
}

interface TaskCommentsSectionProps {
  workspaceId: string;
  taskId: string;
}

export function TaskCommentsSection({
  workspaceId,
  taskId,
}: TaskCommentsSectionProps) {
  const [comments, setComments] = useState<CommentNode[]>([]);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadComments = useCallback(async () => {
    const res = await apiFetch<{ comments: CommentNode[] }>(
      `/api/workspaces/${workspaceId}/tasks/${taskId}/comments`
    );
    setComments(res.comments);
  }, [workspaceId, taskId]);

  useEffect(() => {
    loadComments().catch(() => {});
  }, [loadComments]);

  async function handlePost(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    await apiFetch(`/api/workspaces/${workspaceId}/tasks/${taskId}/comments`, {
      method: "POST",
      body: JSON.stringify({ body: draft.trim(), parentId: replyTo }),
    });
    setDraft("");
    setReplyTo(null);
    await loadComments();
  }

  async function handleAttachFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setStatusMsg(null);
    try {
      const presign = await apiFetch<{ storageKey: string; uploadUrl: string }>(
        `/api/workspaces/${workspaceId}/tasks/${taskId}/attachments/presign`,
        {
          method: "POST",
          body: JSON.stringify({
            fileName: file.name,
            mimeType: file.type || "application/octet-stream",
            sizeBytes: file.size,
          }),
        }
      );

      await apiFetch(
        `/api/workspaces/${workspaceId}/tasks/${taskId}/attachments`,
        {
          method: "POST",
          body: JSON.stringify({
            fileName: file.name,
            mimeType: file.type || "application/octet-stream",
            sizeBytes: file.size,
            storageKey: presign.storageKey,
          }),
        }
      );
      setStatusMsg(`Attached "${file.name}" securely.`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  return (
    <section className="space-y-3 border-t border-[var(--fb-border)] pt-4">
      <div className="flex items-center justify-between">
        <h3 className="font-heading text-sm font-semibold flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-forest dark:text-sage" />
          Discussion & Attachments
        </h3>
        <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs font-medium text-teal hover:underline">
          <Paperclip className="h-3.5 w-3.5" />
          {uploading ? "Attaching..." : "Attach file"}
          <input type="file" className="hidden" onChange={handleAttachFile} />
        </label>
      </div>

      {statusMsg && (
        <p className="text-xs text-forest dark:text-sage">{statusMsg}</p>
      )}

      <div className="space-y-3">
        {comments.map((c) => (
          <div
            key={c.id}
            className="rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] p-3 space-y-2"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium">{c.author.name}</span>
              <button
                type="button"
                onClick={() => setReplyTo(c.id)}
                className="inline-flex items-center gap-1 text-[var(--fb-text-muted)] hover:text-forest"
              >
                <Reply className="h-3 w-3" /> Reply
              </button>
            </div>
            <p className="text-sm whitespace-pre-wrap">{c.body}</p>

            {c.replies && c.replies.length > 0 && (
              <div className="pl-3 border-l-2 border-sage/60 space-y-2 mt-2">
                {c.replies.map((r) => (
                  <div key={r.id} className="text-xs space-y-0.5">
                    <span className="font-medium">{r.author.name}</span>
                    <p className="text-[var(--fb-text-muted)]">{r.body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <form onSubmit={handlePost} className="space-y-2">
        {replyTo && (
          <div className="flex items-center justify-between text-xs text-teal">
            <span>Replying to thread...</span>
            <button type="button" onClick={() => setReplyTo(null)}>
              Cancel
            </button>
          </div>
        )}
        <div className="flex gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Write a comment... Use @name to mention a teammate"
            className="flex-1 rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-forest text-white px-3.5 py-2 text-xs font-medium"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </div>
      </form>
    </section>
  );
}
