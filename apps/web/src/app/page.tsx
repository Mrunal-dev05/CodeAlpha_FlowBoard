"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Check,
  ChevronDown,
  Columns3,
  Leaf,
  Moon,
  Radio,
  Sparkles,
  Sun,
  Workflow,
} from "lucide-react";
import { useTheme } from "@/components/theme/ThemeProvider";

const SAMPLE_PREVIEW_TASKS = [
  { id: "1", title: "Finalize Q2 API schema & OCC guards", status: "In Progress", priority: "HIGH" },
  { id: "2", title: "Review Scandinavian dark-mode contrast", status: "In Review", priority: "MEDIUM" },
  { id: "3", title: "Publish webhook retry documentation", status: "Done", priority: "LOW" },
];

const SAMPLE_TESTIMONIALS = [
  {
    quote:
      "Replacing three disconnected tools with Flowboard gave our product and design squads a calm daily rhythm.",
    author: "Sample Product Lead",
    role: "Illustrative feedback · SaaS Team",
  },
  {
    quote:
      "The grounded AI breakdowns and risk flags surface blockers days before sprint review without adding noise.",
    author: "Sample Engineering Manager",
    role: "Illustrative feedback · Distributed Engineering",
  },
];

const FAQ_ITEMS = [
  {
    q: "How does Flowboard keep multi-tenant workspaces isolated?",
    a: "Every query is scoped by workspaceId with server-side RBAC checks across five roles (Owner, Admin, Project Manager, Member, Viewer) and private project membership verification.",
  },
  {
    q: "Does Flowboard AI fabricate project updates or auto-modify boards?",
    a: "No. Gemini AI responses are grounded in live workspace records with task citations, and every AI-proposed task breakdown requires explicit human review and approval before saving.",
  },
  {
    q: "What happens if two teammates edit the same task simultaneously?",
    a: "Flowboard enforces Optimistic Concurrency Control (versioned writes) and returns a 409 Conflict with the latest snapshot so no teammate's work is silently overwritten.",
  },
];

export default function MarketingHomePage() {
  const { theme, toggleTheme } = useTheme();
  const [previewTab, setPreviewTab] = useState<"board" | "ai" | "analytics">("board");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="min-h-screen bg-[var(--fb-bg)] text-[var(--fb-text)]">
      {/* 1. Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--fb-border)] bg-[var(--fb-bg)]/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 text-forest dark:text-sage">
            <span className="h-8 w-8 rounded-xl bg-forest text-white flex items-center justify-center">
              <Leaf className="h-4 w-4" />
            </span>
            <span className="font-heading text-base font-semibold tracking-tight">
              FLOWBOARD
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm text-[var(--fb-text-muted)]">
            <a href="#capabilities" className="hover:text-[var(--fb-text)]">Capabilities</a>
            <a href="#ai" className="hover:text-[var(--fb-text)]">AI Intelligence</a>
            <a href="#automation" className="hover:text-[var(--fb-text)]">Automation</a>
            <a href="#pricing" className="hover:text-[var(--fb-text)]">Pricing</a>
            <a href="#faq" className="hover:text-[var(--fb-text)]">FAQ</a>
          </nav>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="p-2 rounded-xl border border-[var(--fb-border)] hover:bg-[var(--fb-surface-alt)]"
            >
              {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
            <Link
              href="/login"
              className="text-sm font-medium text-[var(--fb-text-muted)] hover:text-[var(--fb-text)] px-2"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="rounded-xl bg-forest hover:bg-forest-deep text-white px-4 py-2 text-sm font-medium transition-colors"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* 2. Hero Section */}
      <section className="relative overflow-hidden border-b border-[var(--fb-border)] bg-gradient-to-b from-[#F7F6F0] via-[#EFEDE3]/60 to-[#F7F6F0] dark:from-[#18372C] dark:via-[#1E2A25] dark:to-[#16201C]">
        <div className="max-w-5xl mx-auto px-6 py-24 text-center space-y-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-sage/60 bg-mint/50 dark:bg-forest/50 px-3.5 py-1 text-xs font-medium text-forest dark:text-mint">
            <Leaf className="h-3.5 w-3.5" /> Where great teams find their flow.
          </span>

          <h1 className="font-editorial text-5xl sm:text-7xl tracking-tight leading-[1.05]">
            Make space for better work.
          </h1>

          <p className="max-w-2xl mx-auto text-base sm:text-lg text-[var(--fb-text-muted)] leading-relaxed">
            Flowboard brings your projects, people, and ideas together in one
            intelligent workspace — so your team can focus on what truly matters.
          </p>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-xl bg-forest hover:bg-forest-deep text-white px-6 py-3 text-sm font-medium transition-colors"
            >
              Get Started <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#preview"
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--fb-border)] bg-[var(--fb-surface)] hover:bg-[var(--fb-surface-alt)] px-6 py-3 text-sm font-medium transition-colors"
            >
              Explore Flowboard
            </a>
          </div>
        </div>
      </section>

      {/* 3. Product Introduction */}
      <section className="max-w-5xl mx-auto px-6 py-16 text-center space-y-3">
        <p className="text-xs font-semibold uppercase tracking-widest text-teal">
          Calm by design · Enterprise underneath
        </p>
        <h2 className="font-heading text-3xl font-semibold">
          Plan with clarity. Collaborate with purpose. Deliver with intelligence.
        </h2>
        <p className="max-w-2xl mx-auto text-sm text-[var(--fb-text-muted)]">
          Inspired by quiet Scandinavian studios, Flowboard replaces cluttered
          status meetings with synchronized views, real-time presence, and
          explainable AI project intelligence.
        </p>
      </section>

      {/* 4. Interactive Product Preview */}
      <section id="preview" className="max-w-5xl mx-auto px-6 pb-20">
        <div className="rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--fb-border)] pb-4">
            <span className="font-heading text-sm font-semibold">
              Interactive Workspace Preview
            </span>
            <div className="inline-flex rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] p-1 text-xs">
              {(
                [
                  ["board", "Synchronized Board"],
                  ["ai", "Grounded AI"],
                  ["analytics", "Analytics Snapshot"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPreviewTab(id)}
                  className={`rounded-lg px-3 py-1.5 font-medium ${
                    previewTab === id ? "bg-forest text-white" : "text-[var(--fb-text-muted)]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {previewTab === "board" && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {SAMPLE_PREVIEW_TASKS.map((t) => (
                <div
                  key={t.id}
                  className="rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] p-4 space-y-2"
                >
                  <span className="inline-block rounded-md bg-mint/70 dark:bg-forest/50 px-2 py-0.5 text-[11px] font-medium text-forest dark:text-mint">
                    {t.status}
                  </span>
                  <p className="text-sm font-medium">{t.title}</p>
                  <p className="text-xs text-[var(--fb-text-muted)]">Priority: {t.priority}</p>
                </div>
              ))}
            </div>
          )}

          {previewTab === "ai" && (
            <div className="rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] p-5 space-y-2 text-sm">
              <p className="font-medium text-forest dark:text-sage">
                Gemini Project Manager · Citation-Grounded Summary
              </p>
              <p className="text-[var(--fb-text-muted)]">
                Risk Level: <strong>HEALTHY (12/100)</strong>. All milestone dependencies are on track; 1 high-priority API task is in active review with zero blockers.
              </p>
            </div>
          )}

          {previewTab === "analytics" && (
            <div className="grid grid-cols-3 gap-3 text-center">\n              <p className="col-span-3 text-xs text-[var(--fb-text-muted)]">Illustrative sample data, not connected to a live workspace.</p>
              {[
                ["Completion Rate", "84%"],
                ["Active Blockers", "0"],
                ["14-Day Velocity", "+18 tasks"],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] p-4">
                  <p className="text-xs text-[var(--fb-text-muted)]">{k}</p>
                  <p className="mt-1 font-heading text-2xl font-semibold text-forest dark:text-mint">{v}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. Key Capabilities */}
      <section id="capabilities" className="border-y border-[var(--fb-border)] bg-[var(--fb-surface)] py-20">
        <div className="max-w-6xl mx-auto px-6">
          <h2 className="font-heading text-3xl font-semibold text-center mb-12">
            Built for how modern teams actually ship
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { icon: Columns3, title: "4 Synchronized Views", desc: "Switch seamlessly between Kanban, List, Calendar, and Timeline over a single source of truth." },
              { icon: Sparkles, title: "Gemini AI Intelligence", desc: "Break down goals, extract meeting action items, and monitor deterministic risk scores." },
              { icon: Radio, title: "Real-Time Socket.IO", desc: "Live presence, threaded @mentions, and OCC 409 conflict protection across every room." },
              { icon: Workflow, title: "Workflow Automation", desc: "Create idempotent Trigger → Condition → Action rules with execution history. The free demo runs rules inline; durable Redis queues are optional." },
            ].map((item) => (
              <div key={item.title} className="rounded-organic border border-[var(--fb-border)] bg-[var(--fb-bg)] p-6 space-y-3">
                <item.icon className="h-5 w-5 text-forest dark:text-sage" />
                <h3 className="font-heading text-base font-semibold">{item.title}</h3>
                <p className="text-sm text-[var(--fb-text-muted)] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6, 7, 8, 9. Deep-Dive Feature Sections */}
      <section className="max-w-6xl mx-auto px-6 py-20 grid grid-cols-1 md:grid-cols-2 gap-6">
        <article id="ai" className="rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] p-7 space-y-3">
          <Sparkles className="h-5 w-5 text-forest dark:text-sage" />
          <h3 className="font-heading text-xl font-semibold">AI-Powered Productivity</h3>
          <p className="text-sm text-[var(--fb-text-muted)] leading-relaxed">
            Turn rough product specs or meeting transcripts into structured task proposals with subtasks and estimates — always reviewed and approved by your team before touching the board.
          </p>
        </article>

        <article className="rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] p-7 space-y-3">
          <Radio className="h-5 w-5 text-teal" />
          <h3 className="font-heading text-xl font-semibold">Real-Time Collaboration</h3>
          <p className="text-sm text-[var(--fb-text-muted)] leading-relaxed">
            Cookie-authenticated Socket.IO rooms keep presence, threaded task discussions, @mention notifications, and signed-URL attachments synchronized across every collaborator.
          </p>
        </article>

        <article id="automation" className="rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] p-7 space-y-3">
          <Workflow className="h-5 w-5 text-[#8C735D]" />
          <h3 className="font-heading text-xl font-semibold">Workflow Automation</h3>
          <p className="text-sm text-[var(--fb-text-muted)] leading-relaxed">
            Automate overdue escalations, milestone completions, and manager alerts with idempotent execution history. The free hosting profile runs rules inline; persistent Redis workers are optional.
          </p>
        </article>

        <article className="rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] p-7 space-y-3">
          <BarChart3 className="h-5 w-5 text-forest dark:text-sage" />
          <h3 className="font-heading text-xl font-semibold">Delivery Analytics</h3>
          <p className="text-sm text-[var(--fb-text-muted)] leading-relaxed">
            Track 14-day burndown trajectories, priority distributions, and per-teammate workload from PostgreSQL records, with lightweight in-memory caching in the free demo.
          </p>
        </article>
      </section>

      {/* 10. Sample Testimonials (Clearly Labeled) */}
      <section className="border-y border-[var(--fb-border)] bg-[var(--fb-surface)] py-16">
        <div className="max-w-5xl mx-auto px-6 space-y-6">
          <div className="text-center">
            <span className="text-[11px] uppercase tracking-widest text-[var(--fb-text-muted)]">
              Illustrative Sample Scenarios
            </span>
            <h2 className="font-heading text-2xl font-semibold mt-1">
              Designed for calm, high-trust teams
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {SAMPLE_TESTIMONIALS.map((item) => (
              <blockquote
                key={item.author}
                className="rounded-organic border border-[var(--fb-border)] bg-[var(--fb-bg)] p-6 space-y-3"
              >
                <p className="text-sm leading-relaxed">&ldquo;{item.quote}&rdquo;</p>
                <footer className="text-xs text-[var(--fb-text-muted)]">
                  <strong>{item.author}</strong> — {item.role}
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>

      {/* 11. Pricing Section */}
      <section id="pricing" className="max-w-6xl mx-auto px-6 py-20 space-y-10">
        <div className="text-center space-y-2">
          <h2 className="font-heading text-3xl font-semibold">Simple, transparent pricing</h2>
          <p className="text-sm text-[var(--fb-text-muted)]">
            Start free and scale smoothly as your workspaces grow.
          </p>
          <p className="text-xs text-[var(--fb-text-muted)]">
            Team and Enterprise prices are illustrative; subscriptions and billing are not enabled in this demo.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              tier: "Free",
              price: "$0",
              desc: "For solo builders and small squads getting organized.",
              features: ["Up to 3 projects", "4 synchronized views", "Basic task comments & attachments"],
            },
            {
              tier: "Team",
              price: "$12",
              desc: "Per member / month for collaborative product teams.",
              featured: true,
              features: ["Unlimited projects & milestones", "Gemini AI breakdowns & risk engine", "BullMQ workflow automations & analytics"],
            },
            {
              tier: "Enterprise",
              price: "Custom",
              desc: "Dedicated security controls and priority support.",
              features: ["Custom SSO & RBAC policies", "Dedicated Redis & PostgreSQL scaling", "Audit exports & SLA"],
            },
          ].map((plan) => (
            <div
              key={plan.tier}
              className={`rounded-organic border p-7 flex flex-col justify-between space-y-6 ${
                plan.featured
                  ? "border-forest bg-mint/30 dark:bg-forest/30"
                  : "border-[var(--fb-border)] bg-[var(--fb-surface)]"
              }`}
            >
              <div className="space-y-3">
                <h3 className="font-heading text-lg font-semibold">{plan.tier}</h3>
                <p className="font-heading text-3xl font-semibold">{plan.price}</p>
                <p className="text-xs text-[var(--fb-text-muted)]">{plan.desc}</p>
                <ul className="space-y-2 pt-3 text-sm">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-forest dark:text-sage shrink-0" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                href="/register"
                className="block text-center rounded-xl bg-forest hover:bg-forest-deep text-white py-2.5 text-sm font-medium"
              >
                Get Started
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* 12. FAQ Section */}
      <section id="faq" className="max-w-3xl mx-auto px-6 pb-20 space-y-4">
        <h2 className="font-heading text-2xl font-semibold text-center mb-6">
          Frequently Asked Questions
        </h2>
        {FAQ_ITEMS.map((item, idx) => (
          <div
            key={item.q}
            className="rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] overflow-hidden"
          >
            <button
              type="button"
              onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
              className="w-full flex items-center justify-between px-5 py-4 text-left text-sm font-medium"
            >
              <span>{item.q}</span>
              <ChevronDown
                className={`h-4 w-4 transition-transform ${openFaq === idx ? "rotate-180" : ""}`}
              />
            </button>
            {openFaq === idx && (
              <p className="px-5 pb-4 text-sm text-[var(--fb-text-muted)] leading-relaxed">
                {item.a}
              </p>
            )}
          </div>
        ))}
      </section>

      {/* 13. Footer */}
      <footer className="border-t border-[var(--fb-border)] bg-[var(--fb-surface)] py-10">
        <div className="max-w-6xl mx-auto px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--fb-text-muted)]">
          <div className="flex items-center gap-2 text-forest dark:text-sage font-heading font-semibold">
            <Leaf className="h-4 w-4" /> FLOWBOARD
          </div>
          <p>Where great teams find their flow.</p>
          <div className="flex items-center gap-5">
            <Link href="/login" className="hover:underline">Sign in</Link>
            <Link href="/register" className="hover:underline">Get Started</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
