import crypto from "node:crypto";
import { env } from "../config/env";

export function sanitizeFileName(raw: string): string {
  const cleaned = raw
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/_{2,}/g, "_")
    .slice(0, 120);
  return cleaned || "attachment";
}

export function buildStorageKey(
  workspaceId: string,
  taskId: string,
  fileName: string
): string {
  const unique = crypto.randomBytes(8).toString("hex");
  return `workspaces/${workspaceId}/tasks/${taskId}/${unique}-${sanitizeFileName(fileName)}`;
}

/**
 * Creates a short-lived HMAC-SHA256 signed upload or download URL.
 * When S3/R2 credentials are configured, this adapter can swap in
 * @aws-sdk/s3-request-presigner while preserving the exact response contract.
 */
export function createSignedStorageUrl(params: {
  storageKey: string;
  action: "upload" | "download";
  ttlSeconds?: number;
  secret?: string;
}): { url: string; expiresAt: string; signature: string } {
  const ttl = params.ttlSeconds ?? 300;
  const exp = Math.floor(Date.now() / 1000) + ttl;
  const signingSecret = params.secret ?? env.SESSION_SECRET;
  const canonical = `${params.action}:${params.storageKey}:${exp}`;
  const signature = crypto
    .createHmac("sha256", signingSecret)
    .update(canonical)
    .digest("hex");

  const base =
    process.env.STORAGE_PUBLIC_BASE_URL || `${env.API_PUBLIC_URL}/api/storage`;
  const url = `${base}/${params.action}?key=${encodeURIComponent(
    params.storageKey
  )}&exp=${exp}&sig=${signature}`;

  return {
    url,
    expiresAt: new Date(exp * 1000).toISOString(),
    signature,
  };
}

export function verifySignedStorageUrl(params: {
  storageKey: string;
  action: "upload" | "download";
  exp: number;
  sig: string;
  secret?: string;
}): boolean {
  if (!Number.isFinite(params.exp) || params.exp <= Math.floor(Date.now() / 1000)) {
    return false;
  }
  const signingSecret = params.secret ?? env.SESSION_SECRET;
  const expected = crypto
    .createHmac("sha256", signingSecret)
    .update(`${params.action}:${params.storageKey}:${params.exp}`)
    .digest("hex");

  const actualBuf = Buffer.from(params.sig);
  const expectedBuf = Buffer.from(expected);
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}
