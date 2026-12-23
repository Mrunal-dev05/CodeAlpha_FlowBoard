"use client";

import React from "react";
import type { OnlineCollaborator } from "@/hooks/useWorkspaceSocket";

interface PresenceBarProps {
  connected: boolean;
  users: OnlineCollaborator[];
}

export function PresenceBar({ connected, users }: PresenceBarProps) {
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-[var(--fb-border)] bg-[var(--fb-surface)] px-3 py-1.5">
      <span
        className={`h-2 w-2 rounded-full ${
          connected ? "bg-[#244B3B] dark:bg-[#A8BDA5]" : "bg-[#8C735D]"
        }`}
        title={connected ? "Live sync connected" : "Reconnecting..."}
      />
      <div className="flex -space-x-2">
        {users.slice(0, 5).map((u) => (
          <span
            key={u.id}
            title={`${u.name} (online)`}
            className="inline-flex h-6 w-6 items-center justify-center rounded-full border-2 border-[var(--fb-surface)] bg-mint text-[11px] font-semibold text-forest"
          >
            {u.name.slice(0, 1).toUpperCase()}
          </span>
        ))}
      </div>
      <span className="text-xs text-[var(--fb-text-muted)]">
        {users.length > 0 ? `${users.length} online` : connected ? "Live" : "Offline"}
      </span>
    </div>
  );
}
