"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ApiError, apiFetch } from "@/lib/api-client";

function VerifyEmailPageContent() {
  const params = useSearchParams();
  const token = params.get("token") || "";
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const [message, setMessage] = useState("Verifying your email address...");

  useEffect(() => {
    if (!token) {
      setState("error");
      setMessage("Verification token is missing.");
      return;
    }

    apiFetch<{ message: string }>("/api/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ token }),
    })
      .then((res) => {
        setState("ok");
        setMessage(res.message);
      })
      .catch((err) => {
        setState("error");
        setMessage(
          err instanceof ApiError ? err.message : "Verification link is invalid or expired."
        );
      });
  }, [token]);

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-12 bg-[var(--fb-bg)]">
      <div className="w-full max-w-md rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] p-8 text-center shadow-sm">
        <h1 className="font-heading text-2xl font-semibold">Email Verification</h1>
        <p className="mt-3 text-sm text-[var(--fb-text-muted)]">{message}</p>
        {state !== "loading" && (
          <Link
            href={state === "ok" ? "/onboarding" : "/login"}
            className="mt-6 inline-block rounded-xl bg-forest text-white px-5 py-2.5 text-sm font-medium"
          >
            {state === "ok" ? "Continue to Flowboard" : "Back to Sign In"}
          </Link>
        )}
      </div>
    </main>
  );
}


export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[var(--fb-bg)]" />}>
      <VerifyEmailPageContent />
    </Suspense>
  );
}
