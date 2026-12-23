"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FolderPlus,
  Leaf,
  Plus,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { ApiError, apiFetch } from "@/lib/api-client";

const TEAM_SIZES = [
  { value: "JUST_ME", label: "Just me", hint: "Personal focus & clarity" },
  { value: "2_TO_10", label: "2 – 10 people", hint: "Small studio or founding team" },
  { value: "11_TO_50", label: "11 – 50 people", hint: "Growing product organization" },
  { value: "51_TO_200", label: "51 – 200 people", hint: "Multi-squad company" },
  { value: "200_PLUS", label: "200+ people", hint: "Enterprise departments" },
] as const;

const PURPOSES = [
  { value: "PRODUCT_ENGINEERING", label: "Product & Engineering" },
  { value: "DESIGN_CREATIVE", label: "Design & Creative" },
  { value: "OPERATIONS", label: "Operations & Delivery" },
  { value: "MARKETING", label: "Marketing & Launches" },
  { value: "CLIENT_SERVICES", label: "Client Services" },
  { value: "PERSONAL_PROJECTS", label: "Personal Projects" },
] as const;

const PROJECT_SWATCHES = [
  "#244B3B",
  "#628F85",
  "#8C735D",
  "#18372C",
  "#A8BDA5",
];

interface PendingInvite {
  email: string;
  role: "ADMIN" | "PROJECT_MANAGER" | "MEMBER" | "VIEWER";
}

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [workspaceName, setWorkspaceName] = useState("");
  const [teamSize, setTeamSize] = useState<string>("2_TO_10");
  const [purpose, setPurpose] = useState<string>("PRODUCT_ENGINEERING");
  const [workspace, setWorkspace] = useState<{
    id: string;
    name: string;
    slug: string;
  } | null>(null);

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<PendingInvite["role"]>("MEMBER");
  const [invites, setInvites] = useState<PendingInvite[]>([]);

  const [projectName, setProjectName] = useState("");
  const [projectColor, setProjectColor] = useState(PROJECT_SWATCHES[0]);
  const [createdProjectName, setCreatedProjectName] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const slugPreview = useMemo(() => {
    return (
      workspaceName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 36) || "your-workspace"
    );
  }, [workspaceName]);

  async function handleCreateWorkspace() {
    if (workspace) {
      setStep(6);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<{
        workspace: { id: string; name: string; slug: string };
      }>("/api/workspaces", {
        method: "POST",
        body: JSON.stringify({
          name: workspaceName.trim(),
          teamSize,
          purpose,
        }),
      });
      setWorkspace(res.workspace);
      setStep(6);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create workspace");
    } finally {
      setBusy(false);
    }
  }

  function addInviteToList() {
    const cleaned = inviteEmail.trim().toLowerCase();
    if (!cleaned || !cleaned.includes("@")) return;
    if (invites.some((i) => i.email === cleaned)) return;
    setInvites([...invites, { email: cleaned, role: inviteRole }]);
    setInviteEmail("");
  }

  async function handleSendInvites() {
    if (!workspace || invites.length === 0) {
      setStep(7);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await Promise.all(
        invites.map((inv) =>
          apiFetch(`/api/workspaces/${workspace.id}/invitations`, {
            method: "POST",
            body: JSON.stringify(inv),
          })
        )
      );
      setStep(7);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Some invitations failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateFirstProject() {
    if (!workspace || !projectName.trim()) {
      setStep(8);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<{ project: { name: string } }>(
        `/api/workspaces/${workspace.id}/onboarding/first-project`,
        {
          method: "POST",
          body: JSON.stringify({
            name: projectName.trim(),
            color: projectColor,
            visibility: "WORKSPACE",
          }),
        }
      );
      setCreatedProjectName(res.project.name);
      setStep(8);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create project");
    } finally {
      setBusy(false);
    }
  }

  const progressPct = Math.round((step / 8) * 100);

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-4 py-10 bg-[var(--fb-bg)]">
      <div className="w-full max-w-xl rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] p-8 shadow-sm">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2 text-forest dark:text-sage">
            <Leaf className="h-5 w-5" />
            <span className="font-heading text-sm font-semibold tracking-wide">
              FLOWBOARD SETUP
            </span>
          </div>
          <span className="text-xs text-[var(--fb-text-muted)]">
            Step {step} of 8
          </span>
        </div>

        <div className="h-1.5 w-full rounded-full bg-[var(--fb-surface-alt)] overflow-hidden mb-8">
          <div
            className="h-full bg-forest transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-red-300/60 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {step === 1 && (
          <section className="space-y-4">
            <h1 className="font-editorial text-4xl text-[var(--fb-text)]">
              Welcome to Flowboard.
            </h1>
            <p className="text-sm leading-relaxed text-[var(--fb-text-muted)]">
              Where great teams find their flow. In the next two minutes, we will
              create your calm, structured workspace so your projects, teammates,
              and priorities live in one place.
            </p>
            <div className="pt-4">
              <button
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-2 rounded-xl bg-forest hover:bg-forest-deep text-white px-5 py-2.5 text-sm font-medium"
              >
                Begin setup
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </section>
        )}

        {step === 2 && (
          <section className="space-y-4">
            <h2 className="font-heading text-2xl font-semibold">
              Create your workspace
            </h2>
            <p className="text-sm text-[var(--fb-text-muted)]">
              Workspaces isolate your company or team&apos;s projects, roles,
              automations, and AI context. You can create or switch between
              multiple workspaces anytime.
            </p>
            <div className="pt-4 flex items-center justify-between">
              <button
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1.5 text-sm text-[var(--fb-text-muted)] hover:text-[var(--fb-text)]"
              >
                <ArrowLeft className="h-4 w-4" /> Back
              </button>
              <button
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-2 rounded-xl bg-forest hover:bg-forest-deep text-white px-5 py-2.5 text-sm font-medium"
              >
                Create workspace
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </section>
        )}

        {step === 3 && (
          <section className="space-y-4">
            <h2 className="font-heading text-2xl font-semibold">
              Choose a workspace name
            </h2>
            <p className="text-sm text-[var(--fb-text-muted)]">
              Use your company, studio, or department name.
            </p>
            <div>
              <input
                type="text"
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                placeholder="e.g. Nordik Product Studio"
                className="w-full rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-forest"
              />
              <p className="mt-2 text-xs text-[var(--fb-text-muted)]">
                Workspace URL:{" "}
                <span className="font-mono text-forest dark:text-sage">
                  flowboard.app/workspace/{slugPreview}
                </span>
              </p>
            </div>
            <div className="pt-4 flex items-center justify-between">
              <button
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1.5 text-sm text-[var(--fb-text-muted)]"
              >
                <ArrowLeft className="h-4 w-4" /> Back
              </button>
              <button
                disabled={workspaceName.trim().length < 2}
                onClick={() => setStep(4)}
                className="inline-flex items-center gap-2 rounded-xl bg-forest hover:bg-forest-deep text-white px-5 py-2.5 text-sm font-medium disabled:opacity-50"
              >
                Continue <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </section>
        )}

        {step === 4 && (
          <section className="space-y-4">
            <h2 className="font-heading text-2xl font-semibold">
              How large is your team?
            </h2>
            <div className="grid gap-2.5">
              {TEAM_SIZES.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setTeamSize(item.value)}
                  className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left transition-colors ${
                    teamSize === item.value
                      ? "border-forest bg-mint/40 dark:bg-forest/30"
                      : "border-[var(--fb-border)] hover:bg-[var(--fb-surface-alt)]"
                  }`}
                >
                  <div>
                    <p className="text-sm font-medium">{item.label}</p>
                    <p className="text-xs text-[var(--fb-text-muted)]">{item.hint}</p>
                  </div>
                  <Users className="h-4 w-4 text-forest dark:text-sage" />
                </button>
              ))}
            </div>
            <div className="pt-4 flex items-center justify-between">
              <button
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-1.5 text-sm text-[var(--fb-text-muted)]"
              >
                <ArrowLeft className="h-4 w-4" /> Back
              </button>
              <button
                onClick={() => setStep(5)}
                className="inline-flex items-center gap-2 rounded-xl bg-forest hover:bg-forest-deep text-white px-5 py-2.5 text-sm font-medium"
              >
                Continue <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </section>
        )}

        {step === 5 && (
          <section className="space-y-4">
            <h2 className="font-heading text-2xl font-semibold">
              What will you manage here?
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {PURPOSES.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setPurpose(item.value)}
                  className={`rounded-xl border px-4 py-3.5 text-left text-sm font-medium transition-colors ${
                    purpose === item.value
                      ? "border-forest bg-mint/40 dark:bg-forest/30 text-forest dark:text-mint"
                      : "border-[var(--fb-border)] hover:bg-[var(--fb-surface-alt)]"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="pt-4 flex items-center justify-between">
              <button
                onClick={() => setStep(4)}
                className="inline-flex items-center gap-1.5 text-sm text-[var(--fb-text-muted)]"
              >
                <ArrowLeft className="h-4 w-4" /> Back
              </button>
              <button
                disabled={busy}
                onClick={handleCreateWorkspace}
                className="inline-flex items-center gap-2 rounded-xl bg-forest hover:bg-forest-deep text-white px-5 py-2.5 text-sm font-medium disabled:opacity-50"
              >
                {busy ? "Creating workspace..." : "Save & continue"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </section>
        )}

        {step === 6 && (
          <section className="space-y-4">
            <h2 className="font-heading text-2xl font-semibold">
              Invite team members
            </h2>
            <p className="text-sm text-[var(--fb-text-muted)]">
              Add collaborators now or skip and invite them later from Settings.
            </p>

            <div className="flex gap-2">
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="teammate@company.com"
                className="flex-1 rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] px-3.5 py-2 text-sm"
              />
              <select
                value={inviteRole}
                onChange={(e) =>
                  setInviteRole(e.target.value as PendingInvite["role"])
                }
                className="rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] px-3 py-2 text-sm"
              >
                <option value="ADMIN">Admin</option>
                <option value="PROJECT_MANAGER">Project Manager</option>
                <option value="MEMBER">Member</option>
                <option value="VIEWER">Viewer</option>
              </select>
              <button
                type="button"
                onClick={addInviteToList}
                className="rounded-xl border border-forest text-forest dark:text-sage px-3 py-2 text-sm font-medium"
                aria-label="Add invite"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            {invites.length > 0 && (
              <ul className="space-y-2">
                {invites.map((inv) => (
                  <li
                    key={inv.email}
                    className="flex items-center justify-between rounded-xl bg-[var(--fb-bg)] px-3.5 py-2 text-sm"
                  >
                    <span>
                      {inv.email}{" "}
                      <span className="text-xs text-[var(--fb-text-muted)]">
                        ({inv.role})
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setInvites(invites.filter((i) => i.email !== inv.email))
                      }
                      className="text-[var(--fb-text-muted)] hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="pt-4 flex items-center justify-between">
              <button
                onClick={() => setStep(7)}
                className="text-sm text-[var(--fb-text-muted)] hover:underline"
              >
                Skip for now
              </button>
              <button
                disabled={busy}
                onClick={handleSendInvites}
                className="inline-flex items-center gap-2 rounded-xl bg-forest hover:bg-forest-deep text-white px-5 py-2.5 text-sm font-medium"
              >
                {busy
                  ? "Sending invites..."
                  : invites.length > 0
                    ? `Send ${invites.length} invite(s)`
                    : "Continue"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </section>
        )}

        {step === 7 && (
          <section className="space-y-4">
            <h2 className="font-heading text-2xl font-semibold">
              Create your first project
            </h2>
            <p className="text-sm text-[var(--fb-text-muted)]">
              Give your team an immediate home for milestones, boards, and tasks.
            </p>
            <input
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="e.g. Q1 Product Launch"
              className="w-full rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] px-4 py-3 text-sm"
            />
            <div className="flex items-center gap-2.5">
              <span className="text-xs text-[var(--fb-text-muted)]">Accent:</span>
              {PROJECT_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setProjectColor(hex)}
                  style={{ backgroundColor: hex }}
                  className={`h-6 w-6 rounded-full border-2 ${
                    projectColor === hex ? "border-[var(--fb-text)] scale-110" : "border-transparent"
                  }`}
                  aria-label={`Select color ${hex}`}
                />
              ))}
            </div>
            <div className="pt-4 flex items-center justify-between">
              <button
                onClick={() => setStep(8)}
                className="text-sm text-[var(--fb-text-muted)] hover:underline"
              >
                Skip for now
              </button>
              <button
                disabled={busy}
                onClick={handleCreateFirstProject}
                className="inline-flex items-center gap-2 rounded-xl bg-forest hover:bg-forest-deep text-white px-5 py-2.5 text-sm font-medium"
              >
                <FolderPlus className="h-4 w-4" />
                {busy ? "Creating project..." : "Create project"}
              </button>
            </div>
          </section>
        )}

        {step === 8 && (
          <section className="space-y-4 text-center py-4">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-mint/70 text-forest flex items-center justify-center">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h2 className="font-heading text-2xl font-semibold">
              {workspace?.name || "Your workspace"} is ready
            </h2>
            <p className="text-sm text-[var(--fb-text-muted)]">
              {createdProjectName
                ? `First project "${createdProjectName}" has been created and configured.`
                : "Your workspace is configured and ready for your team."}
            </p>
            <div className="pt-4">
              <button
                onClick={() =>
                  router.push(
                    workspace ? `/workspace/${workspace.slug}/settings/members` : "/login"
                  )
                }
                className="inline-flex items-center gap-2 rounded-xl bg-forest hover:bg-forest-deep text-white px-6 py-3 text-sm font-medium"
              >
                <Sparkles className="h-4 w-4" />
                Enter Workspace
              </button>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
