"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ApiError, apiFetch } from "@/lib/api-client";

function AcceptInvitePageContent() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") || "";
  const [status, setStatus] = useState<"loading" | "error">("loading");
  const [message, setMessage] = useState("Accepting workspace invitation...");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("Invitation token is missing.");
      return;
    }

    apiFetch<{ workspace: { slug: string } }>("/api/workspaces/invitations/accept", {
      method: "POST",
      body: JSON.stringify({ token }),
    })
      .then((res) => {
        router.replace(`/workspace/${res.workspace.slug}/settings/members`);
      })
      .catch((err) => {
        setStatus("error");
        setMessage(
          err instanceof ApiError ? err.message : "Unable to accept invitation."
        );
      });
  }, [token, router]);

  return (
    <main className="min-h-screen flex items-center justify-center px-4 bg-[var(--fb-bg)]">
      <div className="max-w-md w-full rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] p-8 text-center">
        <h1 className="font-heading text-xl font-semibold">Workspace Invitation</h1>
        <p className="mt-3 text-sm text-[var(--fb-text-muted)]">{message}</p>
        {status === "error" && (
          <button
            onClick={() => router.push("/login")}
            className="mt-5 rounded-xl bg-forest text-white px-4 py-2 text-sm font-medium"
          >
            Sign in with invited email
          </button>
        )}
      </div>
    </main>
  );
}


export default function AcceptInvitePage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[var(--fb-bg)]" />}>
      <AcceptInvitePageContent />
    </Suspense>
  );
}
