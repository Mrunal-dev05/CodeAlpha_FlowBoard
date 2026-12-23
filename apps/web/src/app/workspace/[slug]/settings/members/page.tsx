"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { LogOut, Moon, Shield, Sun, Trash2, UserPlus } from "lucide-react";
import { ApiError, apiFetch } from "@/lib/api-client";
import { useTheme } from "@/components/theme/ThemeProvider";
import {
  WorkspaceSwitcher,
  type WorkspaceSummary,
} from "@/components/workspace/WorkspaceSwitcher";

interface MemberRow {
  id: string;
  role: string;
  user: { id: string; name: string; email: string };
}

interface InvitationRow {
  id: string;
  email: string;
  role: string;
  expiresAt: string;
}

export default function WorkspaceMembersPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();

  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null);
  const [currentRole, setCurrentRole] = useState<string>("VIEWER");
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [invitations, setInvitations] = useState<InvitationRow[]>([]);

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("MEMBER");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    try {
      const me = await apiFetch<{ workspaces: WorkspaceSummary[] }>("/api/auth/me");
      setWorkspaces(me.workspaces);
      const match = me.workspaces.find((w) => w.slug === params.slug);
      if (!match) {
        router.replace("/onboarding");
        return;
      }
      setActiveWorkspaceId(match.id);
      const detail = await apiFetch<{
        currentUserRole: string;
        workspace: { members: MemberRow[]; invitations?: InvitationRow[] };
      }>(`/api/workspaces/${match.id}`);
      setCurrentRole(detail.currentUserRole);
      setMembers(detail.workspace.members);
      setInvitations(detail.workspace.invitations || []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load workspace");
    }
  }, [params.slug, router]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const canManage = currentRole === "OWNER" || currentRole === "ADMIN";

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!activeWorkspaceId) return;
    setError(null);
    setFeedback(null);
    try {
      await apiFetch(`/api/workspaces/${activeWorkspaceId}/invitations`, {
        method: "POST",
        body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
      });
      setInviteEmail("");
      setFeedback("Invitation sent.");
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not send invite");
    }
  }

  async function handleRoleChange(memberId: string, role: string) {
    if (!activeWorkspaceId) return;
    setError(null);
    try {
      await apiFetch(`/api/workspaces/${activeWorkspaceId}/members/${memberId}`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      });
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Role update denied");
    }
  }

  async function handleRemove(memberId: string) {
    if (!activeWorkspaceId) return;
    setError(null);
    try {
      await apiFetch(`/api/workspaces/${activeWorkspaceId}/members/${memberId}`, {
        method: "DELETE",
      });
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not remove member");
    }
  }

  async function handleLogout() {
    await apiFetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  return (
    <div className="min-h-screen flex bg-[var(--fb-bg)]">
      <aside className="w-64 border-r border-[var(--fb-border)] bg-[var(--fb-surface)] p-4 flex flex-col justify-between">
        <div className="space-y-4">
          <WorkspaceSwitcher workspaces={workspaces} activeSlug={params.slug} />
          <div className="rounded-xl bg-mint/40 dark:bg-forest/30 px-3 py-2 text-xs text-forest dark:text-mint flex items-center gap-2">
            <Shield className="h-4 w-4" />
            Your role: <strong>{currentRole}</strong>
          </div>
        </div>

        <div className="flex items-center justify-between pt-4 border-t border-[var(--fb-border)]">
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-1.5 text-xs text-[var(--fb-text-muted)] hover:text-[var(--fb-text)]"
          >
            {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            {theme === "light" ? "Dark" : "Light"}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 text-xs text-[var(--fb-text-muted)] hover:text-red-600"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </aside>

      <main className="flex-1 max-w-4xl mx-auto p-8 space-y-6">
        <header>
          <h1 className="font-heading text-2xl font-semibold">
            Workspace Members & Roles
          </h1>
          <p className="text-sm text-[var(--fb-text-muted)] mt-1">
            Manage multi-tenant access with role-based permissions.
          </p>
        </header>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}
        {feedback && (
          <div className="rounded-xl bg-mint/60 px-4 py-3 text-sm text-forest">
            {feedback}
          </div>
        )}

        {canManage && (
          <form
            onSubmit={handleInvite}
            className="rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] p-5 flex flex-wrap gap-3"
          >
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="Invite by email..."
              className="flex-1 min-w-[220px] rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] px-3.5 py-2 text-sm"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
              className="rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] px-3 py-2 text-sm"
            >
              {currentRole === "OWNER" && <option value="ADMIN">Admin</option>}
              <option value="PROJECT_MANAGER">Project Manager</option>
              <option value="MEMBER">Member</option>
              <option value="VIEWER">Viewer</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-forest hover:bg-forest-deep text-white px-4 py-2 text-sm font-medium"
            >
              <UserPlus className="h-4 w-4" />
              Send invite
            </button>
          </form>
        )}

        <section className="rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] divide-y divide-[var(--fb-border)]">
          {members.map((m) => (
            <div key={m.id} className="flex items-center justify-between p-4">
              <div>
                <p className="text-sm font-medium">{m.user.name}</p>
                <p className="text-xs text-[var(--fb-text-muted)]">{m.user.email}</p>
              </div>
              <div className="flex items-center gap-2.5">
                {canManage ? (
                  <select
                    value={m.role}
                    onChange={(e) => handleRoleChange(m.id, e.target.value)}
                    className="rounded-lg border border-[var(--fb-border)] bg-[var(--fb-bg)] px-2.5 py-1.5 text-xs"
                  >
                    <option value="OWNER">OWNER</option>
                    <option value="ADMIN">ADMIN</option>
                    <option value="PROJECT_MANAGER">PROJECT_MANAGER</option>
                    <option value="MEMBER">MEMBER</option>
                    <option value="VIEWER">VIEWER</option>
                  </select>
                ) : (
                  <span className="rounded-full bg-[var(--fb-surface-alt)] px-3 py-1 text-xs font-medium">
                    {m.role}
                  </span>
                )}
                {canManage && m.role !== "OWNER" && (
                  <button
                    type="button"
                    onClick={() => handleRemove(m.id)}
                    className="p-1.5 text-[var(--fb-text-muted)] hover:text-red-600"
                    aria-label={`Remove ${m.user.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </section>

        {invitations.length > 0 && (
          <section className="rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] p-5 space-y-2">
            <h2 className="font-heading text-sm font-semibold">
              Pending Invitations
            </h2>
            {invitations.map((inv) => (
              <div
                key={inv.id}
                className="flex items-center justify-between text-sm py-1.5"
              >
                <span>{inv.email}</span>
                <span className="text-xs text-[var(--fb-text-muted)]">
                  {inv.role} · expires{" "}
                  {new Date(inv.expiresAt).toLocaleDateString()}
                </span>
              </div>
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
