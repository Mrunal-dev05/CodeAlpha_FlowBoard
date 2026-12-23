"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ApiError, apiFetch } from "@/lib/api-client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatus(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setStatus(res.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Request failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-12 bg-[var(--fb-bg)]">
      <div className="w-full max-w-md rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] p-8 shadow-sm">
        <h1 className="font-heading text-2xl font-semibold">Reset your password</h1>
        <p className="mt-1.5 text-sm text-[var(--fb-text-muted)]">
          Enter your email and we will send a time-limited reset link.
        </p>

        {status && (
          <div className="mt-4 rounded-xl bg-mint/60 dark:bg-forest/40 px-4 py-3 text-sm text-forest dark:text-mint">
            {status}
          </div>
        )}
        {error && (
          <div className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            className="w-full rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-forest"
          />
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-forest hover:bg-forest-deep text-white font-medium py-2.5 text-sm transition-colors disabled:opacity-60"
          >
            {submitting ? "Sending link..." : "Send reset link"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[var(--fb-text-muted)]">
          <Link href="/login" className="text-forest dark:text-sage hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
