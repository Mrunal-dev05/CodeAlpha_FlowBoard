"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Leaf, Lock, Mail } from "lucide-react";
import { API_BASE_URL, API_PROXY_ENABLED, GOOGLE_OAUTH_ENABLED, ApiError, apiFetch } from "@/lib/api-client";

interface LoginResponse {
  workspaces: Array<{ slug: string }>;
  requiresOnboarding: boolean;
}

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(
    searchParams.get("error") ? "Authentication could not be completed. Please try again." : null
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const data = await apiFetch<LoginResponse>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });

      if (nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")) {
        router.push(nextPath);
      } else if (data.requiresOnboarding || data.workspaces.length === 0) {
        router.push("/onboarding");
      } else {
        router.push(`/workspace/${data.workspaces[0].slug}`);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to sign in");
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

        <h1 className="font-heading text-2xl font-semibold text-[var(--fb-text)]">
          Welcome back
        </h1>
        <p className="mt-1.5 text-sm text-[var(--fb-text-muted)]">
          Sign in to return to your workspace.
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
            <label htmlFor="email" className="block text-sm font-medium mb-1.5">
              Work email
            </label>
            <div className="relative">
              <Mail className="h-4 w-4 absolute left-3.5 top-3 text-[var(--fb-text-muted)]" />
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-forest"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="password" className="block text-sm font-medium">
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-teal hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="h-4 w-4 absolute left-3.5 top-3 text-[var(--fb-text-muted)]" />
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-forest"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-forest hover:bg-forest-deep text-white font-medium py-2.5 px-4 text-sm transition-colors disabled:opacity-60"
          >
            {submitting ? "Signing in..." : "Sign in"}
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
            Continue with Google
          </a>
        ) : (
          <p className="text-center text-xs text-[var(--fb-text-muted)]">
            Google sign-in is not configured for this deployment.
          </p>
        )}

        <p className="mt-6 text-center text-sm text-[var(--fb-text-muted)]">
          New to Flowboard?{" "}
          <Link href="/register" className="font-medium text-forest dark:text-sage hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </main>
  );
}


export default function LoginPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[var(--fb-bg)]" />}>
      <LoginPageContent />
    </Suspense>
  );
}
