"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, FileText, MessageSquare, Paperclip, Reply, Send } from "lucide-react";
import { ApiError, apiFetch } from "@/lib/api-client";

interface CommentNode {
  id: string;
  body: string;
  createdAt: string;
  author: { id: string; name: string };
  replies?: CommentNode[];
}

interface AttachmentNode {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  uploader: { id: string; name: string };
}

interface TaskCommentsSectionProps {
  workspaceId: string;
  taskId: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function TaskCommentsSection({ workspaceId, taskId }: TaskCommentsSectionProps) {
  const [comments, setComments] = useState<CommentNode[]>([]);
  const [attachments, setAttachments] = useState<AttachmentNode[]>([]);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [posting, setPosting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadComments = useCallback(async () => {
    const res = await apiFetch<{ comments: CommentNode[] }>(
      `/api/workspaces/${workspaceId}/tasks/${taskId}/comments`
    );
    setComments(res.comments);
  }, [workspaceId, taskId]);

  const loadAttachments = useCallback(async () => {
    const res = await apiFetch<{ attachments: AttachmentNode[] }>(
      `/api/workspaces/${workspaceId}/tasks/${taskId}/attachments`
    );
    setAttachments(res.attachments);
  }, [workspaceId, taskId]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadComments(), loadAttachments()]).catch((err) => {
      if (!cancelled) setError(err instanceof Error ? err.message : "Could not load task discussion.");
    });
    return () => { cancelled = true; };
  }, [loadComments, loadAttachments]);

  async function handlePost(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim() || posting) return;
    setPosting(true);
    setError(null);
    try {
      await apiFetch(`/api/workspaces/${workspaceId}/tasks/${taskId}/comments`, {
        method: "POST",
        body: JSON.stringify({ body: draft.trim(), parentId: replyTo }),
      });
      setDraft("");
      setReplyTo(null);
      await loadComments();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not post comment.");
    } finally {
      setPosting(false);
    }
  }

  async function handleAttachFile(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    setStatusMsg(null);
    try {
      const presign = await apiFetch<{ storageKey: string; uploadUrl: string; expiresIn: number }>(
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

      const uploadResponse = await fetch(presign.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type || "application/octet-stream" },
        body: file,
      });
      if (!uploadResponse.ok) {
        const reason = await uploadResponse.text().catch(() => "");
        throw new Error(`File upload failed (${uploadResponse.status}). ${reason.slice(0, 180)}`);
      }

      await apiFetch(`/api/workspaces/${workspaceId}/tasks/${taskId}/attachments`, {
        method: "POST",
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type || "application/octet-stream",
          sizeBytes: file.size,
          storageKey: presign.storageKey,
        }),
      });
      await loadAttachments();
      setStatusMsg(`Uploaded "${file.name}" (${formatBytes(file.size)}).`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
      input.value = "";
    }
  }

  async function handleDownload(attachment: AttachmentNode) {
    setError(null);
    try {
      const result = await apiFetch<{ downloadUrl: string }>(
        `/api/workspaces/${workspaceId}/tasks/${taskId}/attachments/${attachment.id}/download-url`
      );
      const link = document.createElement("a");
      link.href = result.downloadUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.download = attachment.fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not download attachment.");
    }
  }

  return (
    <section className="space-y-3 border-t border-[var(--fb-border)] pt-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-heading text-sm font-semibold flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-forest dark:text-sage" />
          Discussion & Attachments
        </h3>
        <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs font-medium text-teal hover:underline">
          <Paperclip className="h-3.5 w-3.5" />
          {uploading ? "Uploading..." : "Attach file"}
          <input type="file" className="hidden" disabled={uploading} onChange={handleAttachFile}
            accept=".png,.jpg,.jpeg,.webp,.gif,.pdf,.txt,.md,.csv,.json,.zip,.docx,.xlsx,.pptx" />
        </label>
      </div>

      {statusMsg && <p role="status" className="text-xs text-forest dark:text-sage">{statusMsg}</p>}
      {error && <p role="alert" className="rounded-lg bg-red-50 dark:bg-red-950/30 px-3 py-2 text-xs text-red-700 dark:text-red-300">{error}</p>}

      <div className="space-y-2">
        {attachments.map((attachment) => (
          <div key={attachment.id} className="flex items-center justify-between gap-3 rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] px-3 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <FileText className="h-4 w-4 shrink-0 text-[var(--fb-text-muted)]" />
              <div className="min-w-0">
                <p className="truncate text-xs font-medium">{attachment.fileName}</p>
                <p className="text-[11px] text-[var(--fb-text-muted)]">{formatBytes(attachment.sizeBytes)} · {attachment.uploader.name}</p>
              </div>
            </div>
            <button type="button" onClick={() => handleDownload(attachment)}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-teal hover:bg-[var(--fb-surface-alt)]"
              aria-label={`Download ${attachment.fileName}`}>
              <Download className="h-3.5 w-3.5" /> Download
            </button>
          </div>
        ))}
      </div>

      <div className="space-y-3">
        {comments.length === 0 ? (
          <p className="text-xs text-[var(--fb-text-muted)]">No comments yet. Start the discussion.</p>
        ) : comments.map((comment) => (
          <div key={comment.id} className="rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium">{comment.author.name}</span>
              <button type="button" onClick={() => setReplyTo(comment.id)}
                className="inline-flex items-center gap-1 text-[var(--fb-text-muted)] hover:text-forest">
                <Reply className="h-3 w-3" /> Reply
              </button>
            </div>
            <p className="text-sm whitespace-pre-wrap">{comment.body}</p>
            {comment.replies && comment.replies.length > 0 && (
              <div className="pl-3 border-l-2 border-sage/60 space-y-2 mt-2">
                {comment.replies.map((reply) => (
                  <div key={reply.id} className="text-xs space-y-0.5">
                    <span className="font-medium">{reply.author.name}</span>
                    <p className="text-[var(--fb-text-muted)]">{reply.body}</p>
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
            <button type="button" onClick={() => setReplyTo(null)}>Cancel</button>
          </div>
        )}
        <div className="flex gap-2">
          <input type="text" value={draft} onChange={(e) => setDraft(e.target.value)}
            placeholder="Write a comment... Use @name to mention a teammate"
            aria-label="Write a comment"
            className="flex-1 rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] px-3 py-2 text-sm" />
          <button type="submit" disabled={posting || !draft.trim()} aria-label="Post comment"
            className="inline-flex items-center gap-1.5 rounded-xl bg-forest text-white px-3.5 py-2 text-xs font-medium disabled:opacity-50">
            <Send className="h-3.5 w-3.5" />
          </button>
        </div>
      </form>
    </section>
  );
}
