"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import type { IncomingNotification } from "@/hooks/useWorkspaceSocket";

interface NotificationCenterProps {
  workspaceId: string;
  liveIncoming?: IncomingNotification | null;
}

export function NotificationCenter({
  workspaceId,
  liveIncoming,
}: NotificationCenterProps) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<IncomingNotification[]>([]);

  const load = useCallback(async () => {
    if (!workspaceId) return;
    const res = await apiFetch<{ notifications: IncomingNotification[] }>(
      `/api/workspaces/${workspaceId}/notifications`
    );
    setItems(res.notifications);
  }, [workspaceId]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  useEffect(() => {
    if (!liveIncoming) return;
    setItems((prev) =>
      prev.some((n) => n.id === liveIncoming.id) ? prev : [liveIncoming, ...prev]
    );
  }, [liveIncoming]);

  const unread = items.filter((n) => !n.isRead).length;

  async function markRead(id: string) {
    await apiFetch(`/api/workspaces/${workspaceId}/notifications/${id}/read`, {
      method: "PATCH",
    });
    setItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
  }

  async function markAllRead() {
    await apiFetch(`/api/workspaces/${workspaceId}/notifications/read-all`, {
      method: "POST",
    });
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className="relative rounded-xl border border-[var(--fb-border)] bg-[var(--fb-surface)] p-2 hover:bg-[var(--fb-surface-alt)]"
        aria-label="Notifications"
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-forest px-1 text-[10px] font-semibold text-white">
            {unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-40 mt-2 w-80 rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] shadow-xl overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--fb-border)] px-4 py-3">
            <span className="font-heading text-sm font-semibold">
              Notifications
            </span>
            {unread > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-xs text-forest dark:text-sage hover:underline"
              >
                <CheckCheck className="h-3.5 w-3.5" /> Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-[var(--fb-border)]">
            {items.length === 0 ? (
              <p className="p-6 text-center text-xs text-[var(--fb-text-muted)]">
                You are all caught up.
              </p>
            ) : (
              items.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => markRead(n.id)}
                  className={`w-full text-left px-4 py-3 hover:bg-[var(--fb-surface-alt)] transition-colors ${
                    n.isRead ? "opacity-70" : "bg-mint/20 dark:bg-forest/20"
                  }`}
                >
                  <p className="text-xs font-semibold">{n.title}</p>
                  <p className="mt-0.5 text-xs text-[var(--fb-text-muted)] line-clamp-2">
                    {n.body}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
