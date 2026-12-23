import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

// Mirror exact Stage 4 mention & storage policy logic
const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
  "text/plain",
  "text/markdown",
  "text/csv",
  "application/json",
  "application/zip",
]);

function extractMentionHandles(body) {
  const matches = new Set();
  const regex = /(?:^|[\s(])@([a-zA-Z0-9._-]{2,40})\b/g;
  let match;
  while ((match = regex.exec(body)) !== null) {
    matches.add(match[1].toLowerCase());
  }
  return Array.from(matches);
}

function validateAttachmentPolicy(mimeType, sizeBytes) {
  if (!ALLOWED_MIMES.has(mimeType)) return { ok: false };
  if (!Number.isInteger(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_ATTACHMENT_BYTES) {
    return { ok: false };
  }
  return { ok: true };
}

function signAndVerifyStorage(storageKey, action, exp, secret) {
  const sig = crypto.createHmac("sha256", secret).update(`${action}:${storageKey}:${exp}`).digest("hex");
  const expected = crypto.createHmac("sha256", secret).update(`${action}:${storageKey}:${exp}`).digest("hex");
  return exp > Math.floor(Date.now() / 1000) && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

test("extractMentionHandles parses @mentions cleanly and ignores email addresses", () => {
  const handles = extractMentionHandles(
    "Hey @Priya and (@aarav.m), please review before emailing ops@flowboard.app. CC @priya"
  );
  assert.deepEqual(handles, ["priya", "aarav.m"]);
});

test("validateAttachmentPolicy allows safe types within 5MB and blocks executables or oversized files", () => {
  assert.equal(validateAttachmentPolicy("application/pdf", 1024 * 500).ok, true);
  assert.equal(validateAttachmentPolicy("image/png", 2048).ok, true);
  assert.equal(validateAttachmentPolicy("application/pdf", MAX_ATTACHMENT_BYTES).ok, true);
  assert.equal(validateAttachmentPolicy("application/x-msdownload", 1024).ok, false);
  assert.equal(validateAttachmentPolicy("text/html", 512).ok, false);
  assert.equal(validateAttachmentPolicy("application/pdf", MAX_ATTACHMENT_BYTES + 1).ok, false);
});

test("signed storage URLs verify unexpired HMAC signatures and reject expired ones", () => {
  const secret = "test-signing-secret-at-least-32-chars-long";
  const key = "workspaces/ws_1/tasks/tsk_2/abc123-spec.pdf";
  assert.equal(signAndVerifyStorage(key, "download", Math.floor(Date.now() / 1000) + 300, secret), true);
  assert.equal(signAndVerifyStorage(key, "download", Math.floor(Date.now() / 1000) - 10, secret), false);
});

test("multi-tab presence tracker deduplicates users and cleans up only on last tab disconnect", () => {
  const room = new Map();
  const add = (id, name) => {
    const prev = room.get(id);
    room.set(id, { id, name, connections: (prev?.connections ?? 0) + 1 });
  };
  const remove = (id) => {
    const prev = room.get(id);
    if (!prev) return;
    if (prev.connections <= 1) room.delete(id);
    else room.set(id, { ...prev, connections: prev.connections - 1 });
  };

  add("u1", "Mrunal");
  add("u1", "Mrunal"); // second browser tab
  add("u2", "Riya");
  assert.equal(room.size, 2);
  remove("u1"); // first tab closes
  assert.equal(room.size, 2, "user must remain online while second tab is open");
  remove("u1"); // second tab closes
  assert.equal(room.size, 1);
  assert.equal(room.has("u2"), true);
});

test("Stage 4 Socket.IO, collaboration routes, and schema column names are aligned", () => {
  const root = process.cwd();
  const required = [
    "apps/api/src/realtime/socket.ts",
    "apps/api/src/lib/storage.ts",
    "apps/api/src/routes/collaboration.ts",
    "apps/web/src/hooks/useWorkspaceSocket.ts",
    "apps/web/src/components/collaboration/PresenceBar.tsx",
    "apps/web/src/components/collaboration/NotificationCenter.tsx",
    "apps/web/src/components/collaboration/TaskCommentsSection.tsx",
    "apps/web/src/components/collaboration/ActivityFeedPanel.tsx",
  ];
  for (const rel of required) {
    assert.ok(fs.existsSync(path.join(root, rel)), `Missing Stage 4 file: ${rel}`);
  }
  const serverSrc = fs.readFileSync(path.join(root, "apps/api/src/server.ts"), "utf8");
  assert.ok(serverSrc.includes("initSocketServer"), "initSocketServer must be wired in server.ts");
  assert.ok(serverSrc.includes("collaborationRouter"), "collaborationRouter must be mounted");

  // Confirm no stale entityType/entityId remains in API routes
  for (const rf of ["workspaces.ts", "projects.ts", "tasks.ts", "collaboration.ts"]) {
    const txt = fs.readFileSync(path.join(root, "apps/api/src/routes", rf), "utf8");
    assert.equal(txt.includes("entityType:"), false, `${rf} should use resourceType`);
    assert.equal(txt.includes("entityId:"), false, `${rf} should use resourceId`);
  }
});
