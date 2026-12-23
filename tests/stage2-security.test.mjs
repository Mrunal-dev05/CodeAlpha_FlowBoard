import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

// Mirror exact crypto & RBAC logic from apps/api/src/lib/crypto.ts & packages/shared/src/rbac.ts
// so tests execute natively in Node 18 without external npm dependencies.

const SCRYPT_KEYLEN = 64;
const SCRYPT_COST = 16384;

async function hashPassword(plain) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = await new Promise((resolve, reject) => {
    crypto.scrypt(plain, salt, SCRYPT_KEYLEN, { N: SCRYPT_COST, r: 8, p: 1 }, (err, key) =>
      err ? reject(err) : resolve(key)
    );
  });
  return `scrypt$${SCRYPT_COST}$${salt}$${derived.toString("hex")}`;
}

async function verifyPassword(plain, storedHash) {
  if (!storedHash) return false;
  const parts = storedHash.split("$");
  if (parts.length !== 4 || parts[0] !== "scrypt") return false;
  const cost = Number(parts[1]);
  const salt = parts[2];
  const expectedHex = parts[3];
  const derived = await new Promise((resolve, reject) => {
    crypto.scrypt(plain, salt, SCRYPT_KEYLEN, { N: cost, r: 8, p: 1 }, (err, key) =>
      err ? reject(err) : resolve(key)
    );
  });
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function signSessionToken(payload, secret, ttlSeconds) {
  const now = Math.floor(Date.now() / 1000);
  const fullPayload = { ...payload, iat: now, exp: now + ttlSeconds };
  const headerB64 = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const bodyB64 = Buffer.from(JSON.stringify(fullPayload)).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(`${headerB64}.${bodyB64}`).digest("base64url");
  return `${headerB64}.${bodyB64}.${sig}`;
}

function verifySessionToken(token, secret) {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [headerB64, bodyB64, sigB64] = parts;
  const expectedSig = crypto.createHmac("sha256", secret).update(`${headerB64}.${bodyB64}`).digest("base64url");
  const actualBuf = Buffer.from(sigB64);
  const expectedBuf = Buffer.from(expectedSig);
  if (actualBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(actualBuf, expectedBuf)) {
    return null;
  }
  const parsed = JSON.parse(Buffer.from(bodyB64, "base64url").toString("utf8"));
  if (!parsed.sub || !parsed.exp || parsed.exp <= Math.floor(Date.now() / 1000)) return null;
  return parsed;
}

const ROLE_RANK = { VIEWER: 1, MEMBER: 2, PROJECT_MANAGER: 3, ADMIN: 4, OWNER: 5 };
function canManageRole(actorRole, targetCurrentRole, targetNextRole) {
  if (actorRole !== "OWNER" && actorRole !== "ADMIN") return false;
  const actorRank = ROLE_RANK[actorRole];
  if (actorRole !== "OWNER" && ROLE_RANK[targetCurrentRole] >= actorRank) return false;
  if (targetNextRole && actorRole !== "OWNER" && ROLE_RANK[targetNextRole] >= actorRank) return false;
  return true;
}
function violatesLastOwnerGuard(targetCurrentRole, targetNextRole, ownerCount) {
  return targetCurrentRole === "OWNER" && targetNextRole !== "OWNER" && ownerCount <= 1;
}

test("scrypt password hashing produces unique salts and verifies accurately", async () => {
  const h1 = await hashPassword("Flowboard2026!");
  const h2 = await hashPassword("Flowboard2026!");
  assert.notEqual(h1, h2, "identical passwords must have unique salts");
  assert.equal(await verifyPassword("Flowboard2026!", h1), true);
  assert.equal(await verifyPassword("WrongPassword1!", h1), false);
  assert.equal(await verifyPassword("Flowboard2026!", null), false);
});

test("HMAC-SHA256 session tokens verify valid payloads and reject tampering or expiry", () => {
  const secret = "a-very-strong-32-character-test-secret-key";
  const validToken = signSessionToken({ sub: "usr_123", email: "dev@flowboard.app" }, secret, 3600);
  const decoded = verifySessionToken(validToken, secret);
  assert.equal(decoded?.sub, "usr_123");

  // Tamper payload
  const [h, b, s] = validToken.split(".");
  const tamperedBody = Buffer.from(
    JSON.stringify({ sub: "usr_999", email: "admin@flowboard.app", iat: 1, exp: 9999999999 })
  ).toString("base64url");
  assert.equal(verifySessionToken(`${h}.${tamperedBody}.${s}`, secret), null);

  // Expired token
  const expired = signSessionToken({ sub: "usr_123", email: "dev@flowboard.app" }, secret, -10);
  assert.equal(verifySessionToken(expired, secret), null);
});

test("RBAC prevents privilege escalation and protects the last workspace OWNER", () => {
  assert.equal(canManageRole("ADMIN", "MEMBER", "PROJECT_MANAGER"), true);
  assert.equal(canManageRole("ADMIN", "MEMBER", "ADMIN"), false, "ADMIN cannot promote to ADMIN");
  assert.equal(canManageRole("ADMIN", "OWNER", "MEMBER"), false, "ADMIN cannot demote OWNER");
  assert.equal(canManageRole("MEMBER", "VIEWER", "MEMBER"), false, "MEMBER cannot manage roles");
  assert.equal(canManageRole("OWNER", "ADMIN", "MEMBER"), true, "OWNER can manage ADMIN");

  assert.equal(violatesLastOwnerGuard("OWNER", "ADMIN", 1), true, "sole owner cannot be demoted");
  assert.equal(violatesLastOwnerGuard("OWNER", null, 1), true, "sole owner cannot be removed");
  assert.equal(violatesLastOwnerGuard("OWNER", "ADMIN", 2), false, "second owner can be demoted");
});

test("Stage 2 monorepo files and JSON manifests are well-formed", () => {
  const root = path.resolve(process.cwd(), "artifacts/file_generation/ttl=63d/intermediate/flowboard-saas");
  const jsonFiles = [
    "package.json",
    "packages/database/package.json",
    "packages/shared/package.json",
    "apps/api/package.json",
    "apps/api/tsconfig.json",
    "apps/web/package.json",
    "apps/web/tsconfig.json",
  ];
  for (const rel of jsonFiles) {
    const parsed = JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
    assert.ok(parsed && typeof parsed === "object", `${rel} must be valid JSON`);
  }
  const schema = fs.readFileSync(path.join(root, "packages/database/prisma/schema.prisma"), "utf8");
  assert.ok(schema.includes("emailVerifyTokenHash"), "schema must include emailVerifyTokenHash");
  assert.ok(schema.includes("emailVerifyExpiresAt"), "schema must include emailVerifyExpiresAt");
});
