import http from "node:http";
import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import { ZodError } from "zod";
import { prisma } from "@flowboard/database";
import { env } from "./config/env";
import { apiRateLimiter, authRateLimiter, csrfOriginGuard } from "./middleware/security";
import { initSocketServer } from "./realtime/socket";
import { aiRouter } from "./routes/ai";
import { analyticsRouter } from "./routes/analytics";
import { automationsRouter } from "./routes/automations";
import { initAutomationWorker } from "./workers/automation-worker";
import { authRouter } from "./routes/auth";
import { collaborationRouter } from "./routes/collaboration";
import { projectsRouter } from "./routes/projects";
import { tasksRouter } from "./routes/tasks";
import { workspacesRouter } from "./routes/workspaces";

export const app = express();
export const httpServer = http.createServer(app);

app.set("trust proxy", 1);
app.use(helmet());
app.use(
  cors({
    origin: env.WEB_APP_URL,
    credentials: true,
  })
);
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

const healthHandler = (_req: Request, res: Response) => {
  res.json({
    status: "ok",
    service: "flowboard-api",
    realtime: "socket.io",
    timestamp: new Date().toISOString(),
  });
};

// Render probes the direct API origin at /health. The Vercel same-origin
// proxy forwards /api/health, so expose both paths before API auth/CSRF guards.
app.get(["/health", "/api/health"], healthHandler);

app.use("/api", apiRateLimiter);
app.use("/api", csrfOriginGuard);
app.use("/api/auth", authRateLimiter, authRouter);
app.use("/api/workspaces", workspacesRouter);
app.use("/api/workspaces", projectsRouter);
app.use("/api/workspaces", tasksRouter);
app.use("/api/workspaces", collaborationRouter);
app.use("/api/workspaces", aiRouter);
app.use("/api/workspaces", automationsRouter);
app.use("/api/workspaces", analyticsRouter);

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: "Validation failed",
      details: err.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
    return;
  }

  console.error("[flowboard-api:error]", err);
  res.status(500).json({
    error:
      env.NODE_ENV === "production"
        ? "Internal server error"
        : err instanceof Error
          ? err.message
          : "Unexpected server error",
  });
});

initSocketServer(httpServer);
initAutomationWorker();

if (require.main === module) {
  httpServer.listen(env.PORT, () => {
    console.info(`Flowboard API + Socket.IO listening on ${env.API_PUBLIC_URL}`);
  });
}

async function gracefulShutdown(signal: string) {
  console.info(`[flowboard-api] Received ${signal}, shutting down gracefully...`);
  httpServer.close(async () => {
    await prisma.$disconnect().catch(() => {});
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on("SIGTERM", () => void gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => void gracefulShutdown("SIGINT"));
