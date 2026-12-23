import type { Server as HttpServer } from "node:http";
import { Server as SocketIOServer, type Socket } from "socket.io";
import { prisma } from "@flowboard/database";
import { env } from "../config/env";
import { verifySessionToken } from "../lib/crypto";
import { SESSION_COOKIE_NAME } from "../middleware/auth";

export interface PresenceUser {
  id: string;
  name: string;
  avatarUrl: string | null;
}

interface AuthedSocket extends Socket {
  data: {
    user?: PresenceUser & { email: string };
    joinedWorkspaces: Set<string>;
  };
}

let ioInstance: SocketIOServer | null = null;

// roomKey ("ws:<id>") -> Map<userId, { user, connections }>
const roomPresence = new Map<
  string,
  Map<string, { user: PresenceUser; connections: number }>
>();

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    out[key] = val;
  }
  return out;
}

function addPresence(roomKey: string, user: PresenceUser): PresenceUser[] {
  let users = roomPresence.get(roomKey);
  if (!users) {
    users = new Map();
    roomPresence.set(roomKey, users);
  }
  const existing = users.get(user.id);
  users.set(user.id, { user, connections: (existing?.connections ?? 0) + 1 });
  return Array.from(users.values()).map((entry) => entry.user);
}

function removePresence(roomKey: string, userId: string): PresenceUser[] {
  const users = roomPresence.get(roomKey);
  if (!users) return [];
  const existing = users.get(userId);
  if (existing) {
    if (existing.connections <= 1) {
      users.delete(userId);
    } else {
      users.set(userId, { ...existing, connections: existing.connections - 1 });
    }
  }
  if (users.size === 0) {
    roomPresence.delete(roomKey);
    return [];
  }
  return Array.from(users.values()).map((entry) => entry.user);
}

export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.WEB_APP_URL,
      credentials: true,
    },
    transports: ["websocket", "polling"],
  });

  // Authenticate every Socket.IO handshake using HttpOnly session cookie
  io.use(async (rawSocket, next) => {
    try {
      const socket = rawSocket as AuthedSocket;
      const cookies = parseCookies(socket.handshake.headers.cookie);
      const token = cookies[SESSION_COOKIE_NAME];
      const payload = verifySessionToken(token, env.SESSION_SECRET);
      if (!payload) {
        next(new Error("UNAUTHORIZED"));
        return;
      }

      const user = await prisma.user.findFirst({
        where: { id: payload.sub, deletedAt: null },
        select: { id: true, name: true, email: true, avatarUrl: true },
      });
      if (!user) {
        next(new Error("UNAUTHORIZED"));
        return;
      }

      socket.data.user = user;
      socket.data.joinedWorkspaces = new Set();
      next();
    } catch {
      next(new Error("UNAUTHORIZED"));
    }
  });

  io.on("connection", (rawSocket) => {
    const socket = rawSocket as AuthedSocket;
    const user = socket.data.user!;

    // Personal notification room
    socket.join(`user:${user.id}`);

    socket.on(
      "workspace:join",
      async (
        workspaceId: string,
        ack?: (res: { ok: boolean; error?: string; online?: PresenceUser[] }) => void
      ) => {
        if (!workspaceId) {
          ack?.({ ok: false, error: "workspaceId required" });
          return;
        }
        const member = await prisma.workspaceMember.findFirst({
          where: { workspaceId, userId: user.id, workspace: { deletedAt: null } },
          select: { id: true },
        });
        if (!member) {
          ack?.({ ok: false, error: "FORBIDDEN_WORKSPACE" });
          return;
        }

        const roomKey = `ws:${workspaceId}`;
        socket.join(roomKey);
        socket.data.joinedWorkspaces.add(workspaceId);

        const online = addPresence(roomKey, {
          id: user.id,
          name: user.name,
          avatarUrl: user.avatarUrl,
        });
        io.to(roomKey).emit("presence:update", { workspaceId, online });
        ack?.({ ok: true, online });
      }
    );

    socket.on(
      "comment:typing",
      (payload: { workspaceId: string; taskId: string; isTyping: boolean }) => {
        if (!socket.data.joinedWorkspaces.has(payload.workspaceId)) return;
        socket.to(`ws:${payload.workspaceId}`).emit("comment:typing", {
          taskId: payload.taskId,
          user: { id: user.id, name: user.name },
          isTyping: Boolean(payload.isTyping),
        });
      }
    );

    socket.on("disconnect", () => {
      for (const workspaceId of socket.data.joinedWorkspaces) {
        const roomKey = `ws:${workspaceId}`;
        const online = removePresence(roomKey, user.id);
        io.to(roomKey).emit("presence:update", { workspaceId, online });
      }
    });
  });

  ioInstance = io;
  return io;
}

export function emitWorkspaceEvent(
  workspaceId: string,
  event: string,
  payload: unknown
): void {
  ioInstance?.to(`ws:${workspaceId}`).emit(event, payload);
}

export function emitUserNotification(userId: string, payload: unknown): void {
  ioInstance?.to(`user:${userId}`).emit("notification:new", payload);
}
