"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Leaf } from "lucide-react";
import { API_BASE_URL, API_PROXY_ENABLED, GOOGLE_OAUTH_ENABLED, ApiError, apiFetch } from "@/lib/api-client";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checks = [
    { label: "At least 8 characters", ok: password.length >= 8 },
    { label: "Uppercase & lowercase letters", ok: /[A-Z]/.test(password) && /[a-z]/.test(password) },
    { label: "At least one number", ok: /[0-9]/.test(password) },
  ];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ name, email, password }),
      });
      router.push("/onboarding");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create account");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-12 bg-[var(--fb-bg)]">
      <div className="w-full max-w-md rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] p-8 shadow-sm">
        <div className="flex items-center gap-2.5 text-forest dark:text-sage mb-6">
          <div className="h-9 w-9 rounded-xl bg-forest text-white flex items-center justify-center">
            <Leaf className="h-5 w-5" />
          </div>
          <span className="font-heading text-lg font-semibold tracking-tight">
            FLOWBOARD
          </span>
        </div>

        <h1 className="font-heading text-2xl font-semibold">
          Make space for better work
        </h1>
        <p className="mt-1.5 text-sm text-[var(--fb-text-muted)]">
          Create your account to set up your first workspace.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-300/60 bg-red-50/80 dark:bg-red-950/30 px-4 py-3 text-sm text-red-700 dark:text-red-300"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="name" className="block text-sm font-medium mb-1.5">
              Full name
            </label>
            <input
              id="name"
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Aarav Mehta"
              className="w-full rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-forest"
            />
          </div>

          <div>
            <label htmlFor="email" className="block text-sm font-medium mb-1.5">
              Work email
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="w-full rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-forest"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium mb-1.5">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a strong password"
              className="w-full rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-forest"
            />
            <ul className="mt-2.5 space-y-1">
              {checks.map((c) => (
                <li
                  key={c.label}
                  className={`flex items-center gap-1.5 text-xs ${
                    c.ok ? "text-forest dark:text-sage" : "text-[var(--fb-text-muted)]"
                  }`}
                >
                  <Check className={`h-3.5 w-3.5 ${c.ok ? "opacity-100" : "opacity-30"}`} />
                  {c.label}
                </li>
              ))}
            </ul>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-forest hover:bg-forest-deep text-white font-medium py-2.5 px-4 text-sm transition-colors disabled:opacity-60"
          >
            {submitting ? "Creating account..." : "Get Started"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-[var(--fb-border)]" />
          <span className="text-xs text-[var(--fb-text-muted)]">or</span>
          <div className="h-px flex-1 bg-[var(--fb-border)]" />
        </div>

        {(API_BASE_URL || API_PROXY_ENABLED) && GOOGLE_OAUTH_ENABLED ? (
          <a
            href={`${API_BASE_URL}/api/auth/google`}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] hover:bg-[var(--fb-surface-alt)] py-2.5 px-4 text-sm font-medium transition-colors"
          >
            Sign up with Google
          </a>
        ) : (
          <p className="text-center text-xs text-[var(--fb-text-muted)]">
            Google sign-in is not configured for this deployment.
          </p>
        )}

        <p className="mt-6 text-center text-sm text-[var(--fb-text-muted)]">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-forest dark:text-sage hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
