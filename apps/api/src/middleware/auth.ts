import type { NextFunction, Request, Response } from "express";
import { prisma } from "@flowboard/database";
import {
  hasPermission,
  type Permission,
  type WorkspaceRole,
} from "@flowboard/shared";
import { env } from "../config/env";
import { verifySessionToken } from "../lib/crypto";

export const SESSION_COOKIE_NAME = "fb_session";

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  emailVerifiedAt: Date | null;
  themePreference: string;
}

export interface WorkspaceContext {
  workspaceId: string;
  memberId: string;
  role: WorkspaceRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      workspaceContext?: WorkspaceContext;
    }
  }
}

export function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    path: "/",
    maxAge: env.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    path: "/",
  });
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const payload = verifySessionToken(token, env.SESSION_SECRET);
  if (!payload) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  const user = await prisma.user.findFirst({
    where: { id: payload.sub, deletedAt: null },
    select: {
      id: true,
      email: true,
      name: true,
      avatarUrl: true,
      emailVerifiedAt: true,
      themePreference: true,
    },
  });

  if (!user) {
    clearSessionCookie(res);
    res.status(401).json({ error: "Session is no longer valid" });
    return;
  }

  req.user = user;
  next();
}

/**
 * Enforces strict multi-tenant isolation and role-based access control.
 * Every workspace-scoped operation MUST pass through this guard.
 */
export function requireWorkspacePermission(permission: Permission) {
  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const workspaceId =
      (req.params.workspaceId as string | undefined) ||
      (req.headers["x-workspace-id"] as string | undefined);

    if (!workspaceId) {
      res.status(400).json({ error: "Workspace identifier is required" });
      return;
    }

    const membership = await prisma.workspaceMember.findFirst({
      where: {
        workspaceId,
        userId: req.user.id,
        workspace: { deletedAt: null },
      },
      select: { id: true, workspaceId: true, role: true },
    });

    if (!membership) {
      res.status(403).json({ error: "You do not have access to this workspace" });
      return;
    }

    const role = membership.role as WorkspaceRole;
    if (!hasPermission(role, permission)) {
      res.status(403).json({
        error: "Insufficient permissions for this action",
        requiredPermission: permission,
      });
      return;
    }

    req.workspaceContext = {
      workspaceId: membership.workspaceId,
      memberId: membership.id,
      role,
    };
    next();
  };
}
