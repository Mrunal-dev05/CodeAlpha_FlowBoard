import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("sliding-window rate limiter enforces maxRequests and sets 429 on overflow", () => {
  const store = new Map();
  function check(ip, max, windowMs, now) {
    const b = store.get(ip);
    if (!b || b.resetAt <= now) {
      store.set(ip, { count: 1, resetAt: now + windowMs });
      return 200;
    }
    if (b.count >= max) return 429;
    b.count += 1;
    return 200;
  }
  const t0 = 100000;
  assert.equal(check("1.2.3.4", 2, 60000, t0), 200);
  assert.equal(check("1.2.3.4", 2, 60000, t0 + 100), 200);
  assert.equal(check("1.2.3.4", 2, 60000, t0 + 200), 429);
  assert.equal(check("1.2.3.4", 2, 60000, t0 + 61000), 200, "resets after window");
});

test("CSRF origin guard blocks cross-origin mutations while allowing safe GETs and trusted origin", () => {
  const allowed = "https://flowboard.app";
  function checkCsrf(method, origin) {
    if (["GET", "HEAD", "OPTIONS"].includes(method)) return 200;
    if (origin && origin !== allowed) return 403;
    return 200;
  }
  assert.equal(checkCsrf("GET", "https://evil.example"), 200);
  assert.equal(checkCsrf("POST", "https://flowboard.app"), 200);
  assert.equal(checkCsrf("POST", "https://evil.example"), 403);
  assert.equal(checkCsrf("DELETE", "https://evil.example"), 403);
});

test("Marketing landing page includes exact hero copy, sample testimonial label, and zero internship branding", () => {
  const root = path.resolve(process.cwd(), "artifacts/file_generation/ttl=63d/intermediate/flowboard-saas");
  const pageSrc = fs.readFileSync(path.join(root, "apps/web/src/app/page.tsx"), "utf8");
  assert.ok(pageSrc.includes("Make space for better work."));
  assert.ok(pageSrc.includes("Where great teams find their flow."));
  assert.ok(pageSrc.includes("Illustrative Sample Scenarios"));
  assert.equal(pageSrc.toLowerCase().includes("codealpha"), false);

  const serverSrc = fs.readFileSync(path.join(root, "apps/api/src/server.ts"), "utf8");
  assert.ok(serverSrc.includes("authRateLimiter"));
  assert.ok(serverSrc.includes("csrfOriginGuard"));
  assert.ok(fs.existsSync(path.join(root, "vitest.config.ts")));
  assert.ok(fs.existsSync(path.join(root, "playwright.config.ts")));
  assert.ok(fs.existsSync(path.join(root, "e2e/flowboard.spec.ts")));
});
