# Flowboard Security Architecture

1. **Password & Token Cryptography**: Passwords use Node native `crypto.scrypt` (`N=16384`, 16-byte random salt, 64-byte key) verified via `crypto.timingSafeEqual`. Verification, password reset, and invitation tokens are stored strictly as SHA-256 hashes.
2. **Session Management**: HMAC-SHA256 signed tokens delivered exclusively via `HttpOnly`, `SameSite=Lax` (`Secure` in production) cookies (`fb_session`). Password hashes and token hashes are stripped from all API responses.
3. **Multi-Tenant Isolation & RBAC**: Every workspace endpoint runs through `requireWorkspacePermission(permission)` enforcing 5-tier RBAC (`OWNER > ADMIN > PROJECT_MANAGER > MEMBER > VIEWER`), anti-privilege-escalation (`canManageRole`), last-owner protection, and `PRIVATE` project visibility checks.
4. **WebSocket Authorization**: Socket.IO handshakes verify `fb_session` cookies before accepting connections and verify `WorkspaceMember` records before admitting sockets into `ws:<workspaceId>` rooms.
5. **Network & Abuse Controls**: Helmet security headers, strict CORS (`credentials: true`), sliding-window rate limiting (`25 req / 15m` on `/api/auth`, `200 req / min` on `/api`), and `csrfOriginGuard` blocking cross-origin state mutations.
6. **Attachment Security**: Strict MIME allowlist, 25 MB size ceiling, tenant-scoped `storageKey` prefix checks, and short-lived HMAC-SHA256 signed upload/download URLs.
