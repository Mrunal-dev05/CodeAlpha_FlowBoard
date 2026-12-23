# Flowboard Testing Strategy

## 1. Automated Unit & Security Suites (Zero External Dependencies)
Run all 7 stage verification suites with Node 18+:
```bash
node --test tests/*.test.mjs
```
Coverage includes:
- `stage2-security.test.mjs`: `scrypt` salt uniqueness/verification, HMAC-SHA256 session tampering & expiry, RBAC anti-escalation & last-owner guards.
- `stage3-projects-tasks.test.mjs`: Fractional Kanban positioning, BFS circular dependency rejection, Timeline span clamping, OCC `409 Conflict` semantics.
- `stage4-realtime-collab.test.mjs`: `@mention` parsing, attachment MIME/size blocking, signed URL expiry, multi-tab presence deduplication, Prisma schema column alignment.
- `stage5-ai-risk.test.mjs`: Deterministic Risk Intelligence classification (`HEALTHY` through `CRITICAL`).
- `stage6-automation-analytics.test.mjs`: Automation condition evaluation and deterministic idempotency keys.
- `stage7-security-landing.test.mjs`: Sliding-window `429` rate limiting, CSRF `403` cross-origin blocking, marketing copy verification.
- `stage8-release.test.mjs`: Deployment manifests, CI workflow, graceful shutdown, and documentation checks.

## 2. Vitest & Playwright E2E
```bash
npm run test:unit
npx playwright install chromium
npm run test:e2e
```
