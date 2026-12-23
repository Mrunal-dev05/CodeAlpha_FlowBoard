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

function storageConfig() {
  const baseUrl = env.SUPABASE_URL.replace(/\/+$/, "");
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!baseUrl || !key) {
    throw new Error(
      "File storage is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
    );
  }
  return { baseUrl, key, bucket: env.SUPABASE_STORAGE_BUCKET };
}

function encodeStoragePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}

async function storageRequest<T>(
  path: string,
  init: RequestInit
): Promise<T> {
  const { baseUrl, key } = storageConfig();
  const response = await fetch(`${baseUrl}/storage/v1${path}`, {
    ...init,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
  });
  const payload = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) {
    const message =
      typeof payload.message === "string"
        ? payload.message
        : typeof payload.error === "string"
          ? payload.error
          : "Supabase Storage request failed";
    throw new Error(`Storage error (${response.status}): ${message}`);
  }
  return payload as T;
}

export async function createSupabaseSignedUploadUrl(storageKey: string): Promise<{
  uploadUrl: string;
  expiresIn: number;
}> {
  const { baseUrl, bucket } = storageConfig();
  const path = encodeStoragePath(storageKey);
  const endpoint = `/object/upload/sign/${encodeURIComponent(bucket)}/${path}`;
  const payload = await storageRequest<{ token?: string }>(endpoint, {
    method: "POST",
    headers: { "x-upsert": "false" },
  });
  if (!payload.token) {
    throw new Error("Supabase Storage did not return an upload token.");
  }
  return {
    uploadUrl: `${baseUrl}/storage/v1${endpoint}?token=${encodeURIComponent(payload.token)}`,
    expiresIn: 2 * 60 * 60,
  };
}

export async function createSupabaseSignedDownloadUrl(
  storageKey: string,
  expiresIn = 300
): Promise<string> {
  const { baseUrl, bucket } = storageConfig();
  const path = encodeStoragePath(storageKey);
  const payload = await storageRequest<{ signedURL?: string; signedUrl?: string }>(
    `/object/sign/${encodeURIComponent(bucket)}/${path}`,
    {
      method: "POST",
      body: JSON.stringify({ expiresIn }),
    }
  );
  const signedUrl = payload.signedURL || payload.signedUrl;
  if (!signedUrl) {
    throw new Error("Supabase Storage did not return a download URL.");
  }
  if (/^https?:\/\//i.test(signedUrl)) return signedUrl;
  if (signedUrl.startsWith("/storage/v1/")) return `${baseUrl}${signedUrl}`;
  return `${baseUrl}/storage/v1${signedUrl.startsWith("/") ? signedUrl : `/${signedUrl}`}`;
}

/** Kept as a deterministic signing helper for unit tests and local tooling. */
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
  const base = process.env.STORAGE_PUBLIC_BASE_URL || `${env.API_PUBLIC_URL}/api/storage`;
  const url = `${base}/${params.action}?key=${encodeURIComponent(params.storageKey)}&exp=${exp}&sig=${signature}`;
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
