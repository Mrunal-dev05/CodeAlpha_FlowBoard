import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env";

interface Bucket {
  count: number;
  resetAt: number;
}

export function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
}) {
  const store = new Map<string, Bucket>();
  let lastCleanupAt = 0;

  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const key = `${options.keyPrefix}:${ip}`;
    const now = Date.now();
    if (now - lastCleanupAt >= options.windowMs) {
      for (const [storedKey, bucket] of store) {
        if (bucket.resetAt <= now) store.delete(storedKey);
      }
      lastCleanupAt = now;
    }
    const existing = store.get(key);

    if (!existing || existing.resetAt <= now) {
      store.set(key, { count: 1, resetAt: now + options.windowMs });
      res.setHeader("X-RateLimit-Limit", String(options.maxRequests));
      res.setHeader("X-RateLimit-Remaining", String(options.maxRequests - 1));
      next();
      return;
    }

    if (existing.count >= options.maxRequests) {
      const retryAfterSec = Math.ceil((existing.resetAt - now) / 1000);
      res.setHeader("Retry-After", String(retryAfterSec));
      res.status(429).json({
        error: "Too many requests. Please wait a moment and try again.",
        retryAfterSeconds: retryAfterSec,
      });
      return;
    }

    existing.count += 1;
    res.setHeader("X-RateLimit-Limit", String(options.maxRequests));
    res.setHeader(
      "X-RateLimit-Remaining",
      String(Math.max(0, options.maxRequests - existing.count))
    );
    next();
  };
}

export const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 25,
  keyPrefix: "auth",
});

export const apiRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 200,
  keyPrefix: "api",
});

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Defense-in-depth CSRF protection for cookie-authenticated mutations:
 * verifies Origin (or Referer) matches the configured WEB_APP_URL.
 */
export function csrfOriginGuard(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }

  const origin = req.headers.origin;
  const referer = req.headers.referer;
  const allowedOrigin = new URL(env.WEB_APP_URL).origin;
  let requestOrigin: string | null = null;

  if (origin) {
    requestOrigin = origin;
  } else if (referer) {
    try {
      requestOrigin = new URL(referer).origin;
    } catch {
      res.status(403).json({ error: "Invalid referer header" });
      return;
    }
  }

  // Cookie-authenticated mutations must identify their browser origin.
  if (!requestOrigin || requestOrigin !== allowedOrigin) {
    res.status(403).json({ error: "Request origin rejected by CSRF policy" });
    return;
  }

  next();
}
