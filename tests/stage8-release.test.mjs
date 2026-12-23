import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("Stage 8 deployment configs, CI workflow, graceful shutdown, seed, and docs exist and are valid", () => {
  const root = path.resolve(process.cwd(), "artifacts/file_generation/ttl=63d/intermediate/flowboard-saas");
  const required = [
    "vercel.json",
    "render.yaml",
    ".github/workflows/ci.yml",
    "packages/database/prisma/seed.ts",
    "README.md",
    "CHANGELOG.md",
    "docs/ARCHITECTURE.md",
    "docs/ROADMAP.md",
    "docs/API_DOCUMENTATION.md",
    "docs/SECURITY.md",
    "docs/TESTING.md",
    "docs/DEPLOYMENT.md",
  ];
  for (const rel of required) {
    assert.ok(fs.existsSync(path.join(root, rel)), `Missing Stage 8 file: ${rel}`);
  }

  const vercel = JSON.parse(fs.readFileSync(path.join(root, "vercel.json"), "utf8"));
  assert.equal(vercel.framework, "nextjs");

  const render = fs.readFileSync(path.join(root, "render.yaml"), "utf8");
  assert.ok(render.includes("flowboard-api"));
  assert.ok(render.includes("healthCheckPath: /health"));

  const serverSrc = fs.readFileSync(path.join(root, "apps/api/src/server.ts"), "utf8");
  assert.ok(serverSrc.includes("SIGTERM"), "API server must handle SIGTERM graceful shutdown");
  assert.ok(serverSrc.includes("prisma.$disconnect"), "API server must disconnect Prisma on shutdown");
});
