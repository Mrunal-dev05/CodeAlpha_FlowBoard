"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowRight,
  BarChart3,
  CalendarDays,
  Check,
  ChevronDown,
  CircleCheck,
  Columns3,
  Leaf,
  Moon,
  Radio,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  Workflow,
  Zap,
} from "lucide-react";
import { useTheme } from "@/components/theme/ThemeProvider";

type PreviewTab = "board" | "ai" | "automations";

const TASKS = [
  { title: "Finalize API schema and OCC guards", status: "In progress", priority: "High", owner: "AK" },
  { title: "Review onboarding experience", status: "In review", priority: "Medium", owner: "RM" },
  { title: "Publish webhook retry guide", status: "Done", priority: "Low", owner: "JS" },
  { title: "Resolve workspace invite edge cases", status: "Backlog", priority: "Urgent", owner: "MP" },
];

const FAQ_ITEMS = [
  {
    q: "How does Flowboard keep workspaces isolated?",
    a: "The application is designed around workspace-scoped records and server-side role checks. Access is enforced by the API; the marketing preview below uses sample data only.",
  },
  {
    q: "Does AI automatically change my tasks?",
    a: "No. AI-generated task proposals are intended to be reviewed by a person before they are saved. The preview demonstrates the review flow, not a live AI request.",
  },
  {
    q: "What happens when two teammates edit the same task?",
    a: "The application includes version-based optimistic concurrency controls. Conflicting updates should be rejected rather than silently overwriting another teammate's changes.",
  },
  {
    q: "Can I use Flowboard for free?",
    a: "The Free tier is the starting point. Team and Enterprise pricing shown here is illustrative; subscription checkout and billing are not enabled in this release.",
  },
];

function ProductWindow() {
  return (
    <div className="relative mx-auto w-full max-w-[620px]">
      <div className="absolute -inset-5 rounded-[2rem] bg-[radial-gradient(circle_at_25%_20%,rgba(168,189,165,.36),transparent_52%),radial-gradient(circle_at_85%_80%,rgba(98,143,133,.2),transparent_45%)] blur-2xl" />
      <div className="relative overflow-hidden rounded-[1.6rem] border border-[var(--fb-border)] bg-[var(--fb-surface)] p-3 shadow-[0_28px_80px_-36px_rgba(24,55,44,.38)]">
        <div className="flex items-center justify-between border-b border-[var(--fb-border)] px-2 pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-forest text-white"><Leaf className="h-3.5 w-3.5" /></span>
            <div>
              <p className="text-xs font-semibold">Nordik Product Studio</p>
              <p className="text-[10px] text-[var(--fb-text-muted)]">Product workspace · Sample data</p>
            </div>
          </div>
          <div className="flex -space-x-2">
            {["MP", "AK", "RS"].map((initials, index) => (
              <span key={initials} className={"flex h-7 w-7 items-center justify-center rounded-full border-2 border-[var(--fb-surface)] text-[9px] font-semibold text-white " + (index === 0 ? "bg-[#628F85]" : index === 1 ? "bg-[#8C735D]" : "bg-[#526A5B]")}>{initials}</span>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 px-2 py-4">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[.16em] text-[var(--fb-text-muted)]">Delivery overview</p>
            <h3 className="mt-1 font-heading text-lg font-semibold">Flowboard Core Launch</h3>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-mint/70 px-3 py-1 text-[10px] font-semibold text-forest dark:bg-forest/50 dark:text-mint"><span className="h-1.5 w-1.5 rounded-full bg-teal" /> On track</span>
        </div>
        <div className="grid grid-cols-3 gap-2 px-2">
          {[["92%", "Delivery health"], ["18", "Open tasks"], ["06", "Team online"]].map(([value, label]) => (
            <div key={label} className="rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] p-3">
              <p className="font-heading text-xl font-semibold text-forest dark:text-mint">{value}</p>
              <p className="mt-1 text-[9px] text-[var(--fb-text-muted)]">{label}</p>
            </div>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 px-2 pb-2">
          <div className="rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] p-3">
            <div className="mb-3 flex items-center justify-between"><span className="text-[10px] font-semibold">Sprint progress</span><span className="text-[10px] text-teal">72%</span></div>
            <div className="h-2 overflow-hidden rounded-full bg-[var(--fb-surface-alt)]"><div className="h-full w-[72%] rounded-full bg-teal" /></div>
            <div className="mt-3 flex justify-between text-[9px] text-[var(--fb-text-muted)]"><span>18 completed</span><span>25 total</span></div>
          </div>
          <div className="rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] p-3">
            <div className="mb-2 flex items-center justify-between"><span className="text-[10px] font-semibold">Priority signals</span><Zap className="h-3 w-3 text-earth" /></div>
            <div className="space-y-2">
              {[["Urgent", "2", "w-1/5"], ["High", "5", "w-2/5"], ["Normal", "11", "w-4/5"]].map(([label, count, width]) => (
                <div key={label} className="flex items-center gap-2 text-[9px]"><span className="w-10 text-[var(--fb-text-muted)]">{label}</span><div className="h-1.5 flex-1 rounded-full bg-[var(--fb-surface-alt)]"><div className={"h-full rounded-full bg-teal " + width} /></div><span className="w-3 text-right">{count}</span></div>
              ))}
            </div>
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-[var(--fb-border)] px-2 pt-3 text-[9px] text-[var(--fb-text-muted)]">
          <span className="inline-flex items-center gap-1"><Radio className="h-3 w-3 text-teal" /> Illustrative product preview</span>
          <span>Not connected to a live workspace</span>
        </div>
      </div>
    </div>
  );
}

function BoardPreview() {
  const columns = [
    { name: "Backlog", count: "04", tasks: [TASKS[3]] },
    { name: "In progress", count: "06", tasks: [TASKS[0]] },
    { name: "In review", count: "03", tasks: [TASKS[1]] },
    { name: "Done", count: "12", tasks: [TASKS[2]] },
  ];
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {columns.map((column) => (
        <div key={column.name} className="min-w-0 rounded-xl bg-[var(--fb-bg)] p-3">
          <div className="mb-3 flex items-center justify-between"><span className="text-xs font-semibold">{column.name}</span><span className="text-[10px] text-[var(--fb-text-muted)]">{column.count}</span></div>
          {column.tasks.map((task) => (
            <div key={task.title} className="rounded-lg border border-[var(--fb-border)] bg-[var(--fb-surface)] p-3 shadow-sm">
              <div className="flex items-center justify-between gap-2"><span className="rounded-md bg-mint/70 px-2 py-0.5 text-[9px] font-semibold text-forest dark:bg-forest/50 dark:text-mint">{task.priority}</span><span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--fb-surface-alt)] text-[9px] font-semibold">{task.owner}</span></div>
              <p className="mt-3 text-xs font-medium leading-relaxed">{task.title}</p>
              <div className="mt-3 flex items-center gap-1 text-[9px] text-[var(--fb-text-muted)]"><CalendarDays className="h-3 w-3" /> Due this sprint</div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function AIRiskPreview() {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
      <div className="rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] p-5 lg:col-span-2">
        <div className="flex items-center justify-between"><span className="text-xs font-semibold">Delivery risk score</span><Sparkles className="h-4 w-4 text-teal" /></div>
        <div className="mt-5 flex items-end gap-2"><span className="font-heading text-5xl font-semibold text-forest dark:text-mint">24</span><span className="pb-2 text-xs text-[var(--fb-text-muted)]">/ 100 · Low risk</span></div>
        <div className="mt-4 h-2 rounded-full bg-[var(--fb-surface-alt)]"><div className="h-2 w-1/4 rounded-full bg-teal" /></div>
        <p className="mt-4 text-xs leading-relaxed text-[var(--fb-text-muted)]">Illustrative score based on sample task signals. A live score requires a connected workspace.</p>
      </div>
      <div className="space-y-3 rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] p-5 lg:col-span-3">
        <div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-teal" /><span className="text-xs font-semibold">Signals worth reviewing</span></div>
        {["One urgent task has no assignee.", "A dependency is waiting for review.", "The current sprint remains within its target range."].map((signal, index) => (
          <div key={signal} className="flex items-start gap-2 rounded-lg border border-[var(--fb-border)] bg-[var(--fb-surface)] p-3 text-xs"><CircleCheck className={"mt-0.5 h-3.5 w-3.5 shrink-0 " + (index === 0 ? "text-earth" : "text-teal")} />{signal}</div>
        ))}
      </div>
    </div>
  );
}

function AutomationPreview() {
  const rules = [
    ["Urgent task created", "Notify project owner", "Enabled"],
    ["Milestone completed", "Post a team update", "Enabled"],
    ["Task overdue", "Flag delivery risk", "Paused"],
  ];
  return (
    <div className="space-y-3">
      {rules.map(([trigger, action, status]) => (
        <div key={trigger} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] p-4">
          <div className="flex min-w-0 items-center gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-mint/70 text-forest dark:bg-forest/50 dark:text-mint"><Workflow className="h-4 w-4" /></span><div className="min-w-0"><p className="text-xs font-semibold">{trigger}</p><p className="mt-1 text-[10px] text-[var(--fb-text-muted)]">{action}</p></div></div>
          <span className={"rounded-full px-2.5 py-1 text-[10px] font-semibold " + (status === "Enabled" ? "bg-mint/70 text-forest dark:bg-forest/50 dark:text-mint" : "bg-[var(--fb-surface-alt)] text-[var(--fb-text-muted)]")}>{status}</span>
        </div>
      ))}
      <p className="text-[10px] text-[var(--fb-text-muted)]">Sample rules for demonstration. Saving and executing rules requires a connected backend.</p>
    </div>
  );
}

export default function MarketingHomePage() {
  const { theme, toggleTheme } = useTheme();
  const [previewTab, setPreviewTab] = useState<PreviewTab>("board");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const tabs: { id: PreviewTab; label: string }[] = [
    { id: "board", label: "Synchronized Board" },
    { id: "ai", label: "AI Risk Engine" },
    { id: "automations", label: "Automations" },
  ];

  return (
    <div className="min-h-screen overflow-x-hidden bg-[var(--fb-bg)] text-[var(--fb-text)]">
      <header className="sticky top-0 z-40 border-b border-[var(--fb-border)] bg-[var(--fb-bg)]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 text-forest dark:text-sage">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest text-white shadow-sm"><Leaf className="h-4 w-4" /></span>
            <span className="font-heading text-base font-bold tracking-tight text-[var(--fb-text)]">FLOWBOARD</span>
          </Link>
          <nav className="hidden items-center gap-7 text-sm text-[var(--fb-text-muted)] md:flex">
            <a href="#preview" className="transition-colors hover:text-[var(--fb-text)]">Preview</a>
            <a href="#capabilities" className="transition-colors hover:text-[var(--fb-text)]">Capabilities</a>
            <a href="#pricing" className="transition-colors hover:text-[var(--fb-text)]">Pricing</a>
            <a href="#faq" className="transition-colors hover:text-[var(--fb-text)]">FAQ</a>
          </nav>
          <div className="flex items-center gap-2">
            <button type="button" onClick={toggleTheme} aria-label="Toggle color theme" className="rounded-xl border border-[var(--fb-border)] bg-[var(--fb-surface)] p-2 transition-colors hover:bg-[var(--fb-surface-alt)]">
              {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
            <Link href="/login" className="hidden px-2 py-2 text-sm font-medium text-[var(--fb-text-muted)] hover:text-[var(--fb-text)] sm:inline-flex">Sign in</Link>
            <Link href="/register" className="inline-flex items-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-forest-deep">Get started <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </div>
      </header>

      <main>
        <section className="relative isolate overflow-hidden border-b border-[var(--fb-border)]" style={{ background: "var(--fb-hero-grad, radial-gradient(circle at 15% 15%, rgba(220,233,218,.7), transparent 42%), linear-gradient(180deg,#F7F6F0,#EFEDE3))" }}>
          <div className="pointer-events-none absolute -left-32 top-8 h-72 w-72 rounded-full bg-sage/20 blur-3xl" />
          <div className="pointer-events-none absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-teal/10 blur-3xl" />
          <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-2 lg:gap-14 lg:py-24">
            <div className="space-y-6">
              <span className="inline-flex items-center gap-2 rounded-full border border-sage/70 bg-mint/60 px-3.5 py-1.5 text-xs font-semibold text-forest dark:bg-forest/50 dark:text-mint"><Sparkles className="h-3.5 w-3.5" /> Where great teams find their flow.</span>
              <h1 aria-label="Make space for better work." className="max-w-xl font-editorial text-5xl leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">Make space for <span className="italic text-forest dark:text-sage">better</span> work.</h1>
              <p className="max-w-xl text-base leading-relaxed text-[var(--fb-text-muted)] sm:text-lg">Bring projects, people, and ideas into one thoughtful workspace. Replace scattered updates with shared context, clear ownership, and calmer delivery.</p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link href="/register" className="inline-flex items-center gap-2 rounded-xl bg-forest px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-forest-deep">Get started free <ArrowRight className="h-4 w-4" /></Link>
                <a href="#preview" className="inline-flex items-center gap-2 rounded-xl border border-[var(--fb-border)] bg-[var(--fb-surface)] px-6 py-3 text-sm font-semibold transition-colors hover:bg-[var(--fb-surface-alt)]">Explore preview <ArrowDownRight className="h-4 w-4" /></a>
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-2 pt-2 text-xs text-[var(--fb-text-muted)]">
                <span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-teal" />Four synchronized views</span>
                <span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-teal" />Human-reviewed AI</span>
                <span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-teal" />Real-time collaboration</span>
              </div>
              <p className="text-[10px] text-[var(--fb-text-muted)]">Product visuals and metrics on this page are illustrative sample data.</p>
            </div>
            <ProductWindow />
          </div>
        </section>

        <section id="preview" className="mx-auto max-w-7xl space-y-7 px-4 py-16 sm:px-6 sm:py-20">
          <div className="mx-auto max-w-2xl space-y-3 text-center">
            <p className="text-xs font-bold uppercase tracking-[.18em] text-teal">Calm by design · Enterprise underneath</p>
            <h2 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">Plan with clarity. Deliver with intelligence.</h2>
            <p className="text-sm leading-relaxed text-[var(--fb-text-muted)]">Explore how a connected workspace brings planning, risk signals, and repeatable workflows into one place.</p>
          </div>
          <div className="rounded-3xl border border-[var(--fb-border)] bg-[var(--fb-surface)] p-4 shadow-[var(--fb-shadow-soft)] sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--fb-border)] pb-4">
              <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-teal" /><div><p className="text-sm font-semibold">Interactive product preview</p><p className="text-[10px] text-[var(--fb-text-muted)]">Illustrative sample workspace</p></div></div>
              <div role="tablist" aria-label="Product preview" className="flex max-w-full flex-wrap gap-1 rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] p-1">
                {tabs.map((tab) => <button key={tab.id} type="button" role="tab" aria-selected={previewTab === tab.id} onClick={() => setPreviewTab(tab.id)} className={"rounded-lg px-3 py-2 text-xs font-semibold transition-colors " + (previewTab === tab.id ? "bg-forest text-white shadow-sm" : "text-[var(--fb-text-muted)] hover:text-[var(--fb-text)]")}>{tab.label}</button>)}
              </div>
            </div>
            <div className="pt-5" role="tabpanel">
              {previewTab === "board" && <BoardPreview />}
              {previewTab === "ai" && <AIRiskPreview />}
              {previewTab === "automations" && <AutomationPreview />}
            </div>
          </div>
        </section>

        <section id="capabilities" className="border-y border-[var(--fb-border)] bg-[var(--fb-surface)] py-16 sm:py-20">
          <div className="mx-auto max-w-7xl space-y-10 px-4 sm:px-6">
            <div className="mx-auto max-w-xl space-y-3 text-center"><p className="text-xs font-bold uppercase tracking-[.18em] text-teal">One workspace, shared context</p><h2 className="font-heading text-3xl font-bold sm:text-4xl">Everything cohesive teams need</h2><p className="text-sm text-[var(--fb-text-muted)]">No noisy widgets. Just clear hierarchy, thoughtful workflows, and intelligence that keeps people in control.</p></div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { icon: Columns3, title: "Four synchronized views", desc: "Kanban, List, Calendar, and Timeline share the same project data." },
                { icon: Sparkles, title: "Grounded AI assistance", desc: "Turn goals and meeting notes into editable task proposals for review." },
                { icon: Users, title: "Real-time collaboration", desc: "Presence, threaded discussions, mentions, and conflict-aware updates." },
                { icon: Workflow, title: "Workflow automation", desc: "Build trigger, condition, and action rules with execution history." },
              ].map((item) => <article key={item.title} className="group rounded-2xl border border-[var(--fb-border)] bg-[var(--fb-bg)] p-6 transition-all hover:-translate-y-1 hover:shadow-[var(--fb-shadow-soft)]"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-mint/70 text-forest transition-colors group-hover:bg-forest group-hover:text-white dark:bg-forest/50 dark:text-mint"><item.icon className="h-5 w-5" /></span><h3 className="mt-5 font-heading text-base font-bold">{item.title}</h3><p className="mt-2 text-sm leading-relaxed text-[var(--fb-text-muted)]">{item.desc}</p></article>)}
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-7xl grid-cols-1 gap-5 px-4 py-16 sm:px-6 md:grid-cols-2">
          <article className="rounded-2xl border border-[var(--fb-border)] bg-[var(--fb-surface)] p-7"><Sparkles className="h-5 w-5 text-teal" /><h3 className="mt-4 font-heading text-xl font-bold">AI that keeps people in control</h3><p className="mt-2 text-sm leading-relaxed text-[var(--fb-text-muted)]">Generate task breakdowns and meeting action items, inspect the proposed changes, and approve them before they reach the board.</p></article>
          <article className="rounded-2xl border border-[var(--fb-border)] bg-[var(--fb-surface)] p-7"><Radio className="h-5 w-5 text-teal" /><h3 className="mt-4 font-heading text-xl font-bold">Collaboration without guesswork</h3><p className="mt-2 text-sm leading-relaxed text-[var(--fb-text-muted)]">Keep project discussions, collaborator presence, and version-aware task updates connected to the work itself.</p></article>
          <article className="rounded-2xl border border-[var(--fb-border)] bg-[var(--fb-surface)] p-7"><Workflow className="h-5 w-5 text-earth" /><h3 className="mt-4 font-heading text-xl font-bold">Automations with a clear audit trail</h3><p className="mt-2 text-sm leading-relaxed text-[var(--fb-text-muted)]">Define repeatable triggers and actions, then review execution history instead of relying on invisible background behaviour.</p></article>
          <article className="rounded-2xl border border-[var(--fb-border)] bg-[var(--fb-surface)] p-7"><BarChart3 className="h-5 w-5 text-forest dark:text-sage" /><h3 className="mt-4 font-heading text-xl font-bold">Delivery analytics</h3><p className="mt-2 text-sm leading-relaxed text-[var(--fb-text-muted)]">Understand completion, priority distribution, delivery risk, and team workload from project activity.</p></article>
        </section>

        <section className="border-y border-[var(--fb-border)] bg-[var(--fb-surface)] py-16">
          <div className="mx-auto max-w-5xl space-y-6 px-4 sm:px-6">
            <div className="text-center"><p className="text-[11px] font-bold uppercase tracking-[.18em] text-teal">Illustrative Sample Scenarios</p><h2 className="mt-2 font-heading text-2xl font-bold sm:text-3xl">Crafted for quiet focus and shipping velocity</h2></div>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <blockquote className="rounded-2xl border border-[var(--fb-border)] bg-[var(--fb-bg)] p-6"><p className="text-sm leading-relaxed">“Moving our roadmap, sprint board, and weekly summaries into one shared workspace made delivery conversations more focused.”</p><footer className="mt-4 text-xs text-[var(--fb-text-muted)]"><strong>Sample Product Lead</strong> · Illustrative scenario</footer></blockquote>
              <blockquote className="rounded-2xl border border-[var(--fb-border)] bg-[var(--fb-bg)] p-6"><p className="text-sm leading-relaxed">“A clear risk view helps us spot blocked dependencies and unassigned urgent work before a milestone slips.”</p><footer className="mt-4 text-xs text-[var(--fb-text-muted)]"><strong>Sample Engineering Manager</strong> · Illustrative scenario</footer></blockquote>
            </div>
          </div>
        </section>

        <section id="pricing" className="mx-auto max-w-7xl space-y-9 px-4 py-16 sm:px-6 sm:py-20">
          <div className="space-y-2 text-center"><h2 className="font-heading text-3xl font-bold sm:text-4xl">Simple, transparent pricing</h2><p className="text-sm text-[var(--fb-text-muted)]">Start with the essentials and grow when your team needs more.</p><p className="text-xs text-[var(--fb-text-muted)]">Team and Enterprise prices are illustrative. Subscription checkout and billing are not enabled.</p></div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {[
              { tier: "Free", price: "$0", suffix: "forever", desc: "For solo builders and small squads.", features: ["Up to 3 projects", "Four synchronized views", "Task comments and basic collaboration"], featured: false },
              { tier: "Team", price: "$12", suffix: "per member / month", desc: "For growing product and engineering teams.", features: ["Unlimited projects and workspaces", "AI breakdowns and risk intelligence", "Workflow automation and analytics"], featured: true },
              { tier: "Enterprise", price: "Custom", suffix: "tailored plan", desc: "For organizations with advanced requirements.", features: ["Custom RBAC and SSO policies", "Dedicated infrastructure options", "Audit exports and SLA options"], featured: false },
            ].map((plan) => <article key={plan.tier} className={"flex flex-col justify-between rounded-2xl border p-7 " + (plan.featured ? "border-forest bg-mint/30 shadow-md dark:bg-forest/30" : "border-[var(--fb-border)] bg-[var(--fb-surface)]")}><div><div className="flex items-center justify-between"><h3 className="font-heading text-lg font-bold">{plan.tier}</h3>{plan.featured && <span className="rounded-full bg-forest px-2.5 py-1 text-[10px] font-bold text-white">POPULAR</span>}</div><p className="mt-4 font-heading text-3xl font-bold">{plan.price}</p><p className="text-xs text-[var(--fb-text-muted)]">{plan.suffix}</p><p className="mt-3 text-sm text-[var(--fb-text-muted)]">{plan.desc}</p><ul className="mt-5 space-y-3">{plan.features.map((feature) => <li key={feature} className="flex items-start gap-2 text-sm"><Check className="mt-0.5 h-4 w-4 shrink-0 text-teal" />{feature}</li>)}</ul></div><Link href="/register" className={"mt-8 block rounded-xl px-4 py-3 text-center text-sm font-semibold transition-colors " + (plan.featured ? "bg-forest text-white hover:bg-forest-deep" : "border border-[var(--fb-border)] hover:bg-[var(--fb-surface-alt)]")}>{plan.tier === "Enterprise" ? "Contact / Get started" : "Get started"}</Link></article>)}
          </div>
        </section>

        <section id="faq" className="mx-auto max-w-3xl space-y-4 px-4 pb-20 sm:px-6">
          <div className="mb-7 text-center"><p className="text-xs font-bold uppercase tracking-[.18em] text-teal">Good to know</p><h2 className="mt-2 font-heading text-3xl font-bold">Frequently asked questions</h2></div>
          {FAQ_ITEMS.map((item, index) => <div key={item.q} className="overflow-hidden rounded-2xl border border-[var(--fb-border)] bg-[var(--fb-surface)]"><button type="button" aria-expanded={openFaq === index} onClick={() => setOpenFaq(openFaq === index ? null : index)} className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold"><span>{item.q}</span><ChevronDown className={"h-4 w-4 shrink-0 transition-transform " + (openFaq === index ? "rotate-180" : "")} /></button>{openFaq === index && <p className="px-5 pb-5 text-sm leading-relaxed text-[var(--fb-text-muted)]">{item.a}</p>}</div>)}
        </section>
      </main>

      <footer className="border-t border-[var(--fb-border)] bg-[var(--fb-surface)] py-9">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-[var(--fb-text-muted)] sm:px-6">
          <div className="flex items-center gap-2 font-heading font-bold text-forest dark:text-sage"><Leaf className="h-4 w-4" /> FLOWBOARD</div>
          <p>Where great teams find their flow.</p>
          <div className="flex items-center gap-5"><Link href="/login" className="hover:underline">Sign in</Link><Link href="/register" className="hover:underline">Get started</Link><a href="#preview" className="hover:underline">Explore preview</a></div>
        </div>
      </footer>
    </div>
  );
}
