const configuredApiUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
export const API_PROXY_ENABLED = process.env.NEXT_PUBLIC_API_PROXY === "true";
export const GOOGLE_OAUTH_ENABLED = process.env.NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED === "true";
export const API_BASE_URL = API_PROXY_ENABLED ? "" : configuredApiUrl || (process.env.NODE_ENV === "development" ? "http://localhost:4000" : "");

export class ApiError extends Error {
  status: number;
  details?: Array<{ path: string; message: string }>;
  constructor(message: string, status: number, details?: Array<{ path: string; message: string }>) {
    super(message); this.name = "ApiError"; this.status = status; this.details = details;
  }
}
export async function apiRequest(path: string, init: RequestInit = {}): Promise<Response> {
  if (!API_BASE_URL && !API_PROXY_ENABLED) {
    throw new ApiError("Flowboard API is not connected yet. Configure FLOWBOARD_API_ORIGIN and enable the same-origin API proxy in Vercel.", 503);
  }
  const headers = new Headers(init.headers);
  if (typeof init.body === "string" && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  return fetch(API_BASE_URL + path, { ...init, credentials: "include", headers });
}
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await apiRequest(path, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data?.error || "Request failed", res.status, data?.details);
  return data as T;
}
