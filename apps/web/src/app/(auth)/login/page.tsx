"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Leaf } from "lucide-react";

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="h-5 w-5">
      <path fill="#FFC107" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.7c3.9-3.6 6-8.8 6-15Z" />
      <path fill="#FF3D00" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.7-5.1c-1.8 1.2-4 1.9-6.8 1.9-5.2 0-9.6-3.5-11.2-8.2H5.9v5.3A20 20 0 0 0 24 44Z" />
      <path fill="#4CAF50" d="M12.8 27.7a12 12 0 0 1 0-7.4V15H5.9a20 20 0 0 0 0 18l6.9-5.3Z" />
      <path fill="#1976D2" d="M24 12.1c3 0 5.7 1 7.8 3.1l5.8-5.8A19.4 19.4 0 0 0 24 4 20 20 0 0 0 5.9 15l6.9 5.3c1.6-4.7 6-8.2 11.2-8.2Z" />
    </svg>
  );
}

function LoginPageContent() {
  const searchParams = useSearchParams();
  const hasAuthError = Boolean(searchParams.get("error"));

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-12 bg-[var(--fb-bg)]">
      <div className="w-full max-w-md rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] p-8 shadow-sm">
        <div className="flex items-center gap-2.5 text-forest dark:text-sage mb-8">
          <div className="h-9 w-9 rounded-xl bg-forest text-white flex items-center justify-center">
            <Leaf className="h-5 w-5" />
          </div>
          <span className="font-heading text-lg font-semibold tracking-tight">FLOWBOARD</span>
        </div>

        <h1 className="font-heading text-2xl font-semibold text-[var(--fb-text)]">
          Welcome to Flowboard
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--fb-text-muted)]">
          Sign in securely with your Google account to continue to your workspace.
        </p>

        {hasAuthError && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-red-300/60 bg-red-50/80 dark:bg-red-950/30 px-4 py-3 text-sm text-red-700 dark:text-red-300"
          >
            Google sign-in could not be completed. Please try again.
          </div>
        )}

        <a
          href="/api/auth/google"
          className="mt-8 w-full flex items-center justify-center gap-3 rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg)] hover:bg-[var(--fb-surface-alt)] py-3 px-4 text-sm font-semibold text-[var(--fb-text)] transition-colors focus:outline-none focus:ring-2 focus:ring-forest focus:ring-offset-2"
        >
          <GoogleMark />
          Continue with Google
        </a>

        <p className="mt-5 text-center text-xs leading-relaxed text-[var(--fb-text-muted)]">
          New to Flowboard? Your account will be created automatically when you continue with Google.
        </p>
        <p className="mt-7 text-center text-xs text-[var(--fb-text-muted)]">
          By continuing, you agree to use Flowboard in accordance with your organization’s policies.
        </p>
        <div className="mt-7 text-center">
          <Link href="/" className="text-sm font-medium text-forest dark:text-sage hover:underline">
            Back to home
          </Link>
        </div>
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
