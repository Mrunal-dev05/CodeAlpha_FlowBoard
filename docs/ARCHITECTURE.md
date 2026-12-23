# FLOWBOARD — System Architecture (Stage 1)

## 1. High-Level Topology
Flowboard separates stateless web rendering from persistent WebSocket and background job execution:

- **Frontend (`apps/web` — Vercel):** Next.js (App Router), React, TypeScript, Tailwind CSS, shadcn/ui, Framer Motion, TanStack Query, React Hook Form + Zod. Handles SSR marketing pages, protected workspace routes, and server-side session verification.
- **Persistent Realtime & Worker Backend (`apps/api` — Render):** Node.js + Express + Socket.IO + BullMQ + Redis + Gemini API SDK. Owns persistent WebSocket rooms (`workspace:<id>`, `project:<id>`), REST API v1 (`/api/v1/*`), RBAC enforcement, AI tool-grounded queries, and automation workers.
- **Shared Database Layer (`packages/database`):** PostgreSQL 16 + Prisma ORM (22 normalized tables with strict `workspaceId` scoping, composite indexes, soft deletes, and optimistic concurrency `version` columns).
- **Shared Contracts (`packages/shared`):** Design tokens, Zod request/response schemas, and RBAC permission matrices shared across frontend and backend.
- **Infrastructure:** Managed PostgreSQL (Neon/Supabase), Managed Redis (Upstash/Render Redis) for caching + Socket.IO Redis Adapter + BullMQ queues, S3/Cloudflare R2 for signed-URL file attachments.

## 2. Multi-Tenant Isolation & RBAC
- Every protected request resolves `req.user` from an `HttpOnly`, `Secure`, `SameSite=Lax` session cookie (or Bearer JWT for Socket.IO handshake) and verifies `WorkspaceMember(workspaceId, userId)`.
- All database queries scope explicitly by `workspaceId`—IDOR attacks against foreign resource IDs return `404 Not Found`.
- Role hierarchy: `OWNER > ADMIN > PROJECT_MANAGER > MEMBER > VIEWER`. Audit logs (`ActivityLog`) are append-only for non-system actors.

## 3. Real-Time Sync & Concurrency Control
- Socket.IO rooms require server-side membership validation before `socket.join()`.
- Concurrent task edits pass `expectedVersion` in `PATCH /api/v1/tasks/:id`. If `task.version !== expectedVersion`, the server rejects with `409 Conflict` and returns the latest server record so the client prompts merge/refresh instead of silently overwriting.

## 4. Gemini AI Grounded Architecture
- All Gemini calls run strictly server-side using `GEMINI_API_KEY`.
- The AI Project Manager executes controlled, workspace-scoped Prisma read queries (overdue tasks, blockers, workload counts, milestone status) and passes only authorized records as structured context, logging token consumption to `AIUsage`.
- Risk Intelligence starts as an explainable rule-based score (`HEALTHY`, `NEEDS_ATTENTION`, `AT_RISK`, `CRITICAL`) returning transparent `riskReasons`.
