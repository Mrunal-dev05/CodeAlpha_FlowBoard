# Flowboard API & Real-Time Documentation

Base URL (local): `http://localhost:4000`  
Authentication: `HttpOnly`, `SameSite=Lax` signed session cookie (`fb_session`). All mutating endpoints enforce CSRF `Origin` validation.

## 1. Authentication (`/api/auth`)
- `POST /api/auth/register` — Register account (`scrypt` password hash + 24h email verification token).
- `POST /api/auth/login` — Authenticate and issue `fb_session` cookie.
- `POST /api/auth/logout` — Clear session cookie.
- `GET /api/auth/me` — Return authenticated user and workspace memberships.
- `POST /api/auth/verify-email` — Consume SHA-256 hashed verification token.
- `POST /api/auth/forgot-password` & `POST /api/auth/reset-password` — Enumeration-safe password recovery.
- `GET /api/auth/google` & `/callback` — Google OAuth 2.0 with CSRF `state` cookie.

## 2. Multi-Tenant Workspaces & RBAC (`/api/workspaces`)
- `GET /api/workspaces` — List authenticated user's workspaces.
- `POST /api/workspaces` — Create workspace + assign `OWNER`.
- `GET / PATCH / DELETE /api/workspaces/:workspaceId` — Workspace details/update/soft-delete.
- `POST /api/workspaces/:workspaceId/invitations` — Invite member (`ADMIN`/`OWNER`, anti-escalation enforced).
- `POST /api/workspaces/invitations/accept` — Accept signed invitation token.
- `PATCH / DELETE /api/workspaces/:workspaceId/members/:memberId` — Role update / removal with last-`OWNER` guard.
- `POST /api/workspaces/:workspaceId/onboarding/first-project` — Create initial onboarding project.

## 3. Projects, Milestones & Tasks
- `GET / POST / PATCH / DELETE /api/workspaces/:workspaceId/projects[/:projectId]`
- `POST / PATCH /api/workspaces/:workspaceId/projects/:projectId/milestones[/:milestoneId]`
- `GET / POST /api/workspaces/:workspaceId/tasks` — Multi-filter task queries & creation.
- `PATCH /api/workspaces/:workspaceId/tasks/:taskId` — **OCC Protected** (`expectedVersion` required; returns `409 Conflict` with `serverTask` on stale writes).
- `POST /api/workspaces/:workspaceId/tasks/:taskId/reorder` — Fractional Kanban drop with OCC check.
- `POST / PATCH / DELETE .../tasks/:taskId/subtasks[/:subtaskId]`
- `POST / DELETE .../tasks/:taskId/dependencies[/:blockerId]` — BFS cycle detection rejects circular blockers (`400 CIRCULAR_DEPENDENCY`).
- `POST .../tasks/:taskId/time-entries` — Log time entries.

## 4. Collaboration, Notifications & Socket.IO
- `GET / POST / PATCH / DELETE .../tasks/:taskId/comments[/:commentId]` — Threaded comments + `@mention` notifications.
- `POST .../tasks/:taskId/attachments/presign` & `POST .../attachments` & `GET .../attachments/:id/download-url` — MIME/25MB validated signed-URL flow.
- `GET / PATCH / POST .../notifications` & `GET .../activity` — Notification center and append-only audit feed.
- **Socket.IO Events**: `workspace:join` (membership-verified), `presence:update`, `comment:typing`, `comment:created`, `attachment:created`, `notification:new`, `tasks:batch_created`.

## 5. Gemini AI, Automations & Analytics
- `GET /api/workspaces/:workspaceId/ai/projects/:projectId/risk` — Deterministic Risk Intelligence report.
- `POST .../ai/chat`, `POST .../ai/task-breakdown`, `POST .../ai/meeting-notes`, `POST .../ai/approve-tasks`, `POST .../ai/weekly-report`.
- `GET / POST / PATCH / DELETE .../automations[/:id]` & `POST .../automations/dispatch` — BullMQ idempotent rules.
- `GET /api/workspaces/:workspaceId/analytics?days=14` — Redis-cached live delivery analytics.
