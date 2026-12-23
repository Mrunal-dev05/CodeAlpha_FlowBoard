"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ApiError, apiFetch } from "@/lib/api-client";

function ResetPasswordPageContent() {
  const params = useSearchParams();
  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, password }),
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not reset password");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-12 bg-[var(--fb-bg)]">
      <div className="w-full max-w-md rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] p-8 shadow-sm">
        <h1 className="font-heading text-2xl font-semibold">Choose a new password</h1>

        {done ? (
          <div className="mt-4 space-y-4">
            <p className="rounded-xl bg-mint/60 px-4 py-3 text-sm text-forest">
              Your password has been updated.
            </p>
            <Link
              href="/login"
              className="block text-center rounded-xl bg-forest text-white py-2.5 text-sm font-medium"
            >
              Return to sign in
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="New password (8+ chars, upper/lower/number)"
              className="w-full rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] px-3.5 py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={submitting || !token}
              className="w-full rounded-xl bg-forest hover:bg-forest-deep text-white font-medium py-2.5 text-sm disabled:opacity-60"
            >
              {submitting ? "Updating..." : "Update password"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}


export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[var(--fb-bg)]" />}>
      <ResetPasswordPageContent />
    </Suspense>
  );
}
