"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronsUpDown, Plus } from "lucide-react";

export interface WorkspaceSummary {
  id: string;
  name: string;
  slug: string;
  role: string;
}

interface WorkspaceSwitcherProps {
  workspaces: WorkspaceSummary[];
  activeSlug: string;
}

export function WorkspaceSwitcher({
  workspaces,
  activeSlug,
}: WorkspaceSwitcherProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const active =
    workspaces.find((w) => w.slug === activeSlug) || workspaces[0];

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full flex items-center justify-between rounded-xl border border-[var(--fb-border)] bg-[var(--fb-surface)] px-3 py-2 text-left text-sm hover:bg-[var(--fb-surface-alt)] transition-colors"
      >
        <div className="min-w-0">
          <p className="truncate font-heading font-semibold text-[var(--fb-text)]">
            {active?.name || "Select workspace"}
          </p>
          <p className="truncate text-xs text-[var(--fb-text-muted)]">
            {active?.role}
          </p>
        </div>
        <ChevronsUpDown className="h-4 w-4 shrink-0 text-[var(--fb-text-muted)]" />
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-30 mt-1.5 rounded-xl border border-[var(--fb-border)] bg-[var(--fb-surface)] p-1.5 shadow-lg">
          {workspaces.map((ws) => (
            <button
              key={ws.id}
              type="button"
              onClick={() => {
                setOpen(false);
                router.push(`/workspace/${ws.slug}/settings/members`);
              }}
              className="w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm hover:bg-[var(--fb-surface-alt)]"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{ws.name}</p>
                <p className="text-[11px] text-[var(--fb-text-muted)]">
                  {ws.role}
                </p>
              </div>
              {ws.slug === activeSlug && (
                <Check className="h-4 w-4 text-forest dark:text-sage" />
              )}
            </button>
          ))}

          <div className="my-1 h-px bg-[var(--fb-border)]" />
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              router.push("/onboarding");
            }}
            className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium text-forest dark:text-sage hover:bg-[var(--fb-surface-alt)]"
          >
            <Plus className="h-4 w-4" />
            New workspace
          </button>
        </div>
      )}
    </div>
  );
}
