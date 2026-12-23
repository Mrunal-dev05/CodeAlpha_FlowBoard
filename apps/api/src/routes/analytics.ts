import { Router, type Request, type Response } from "express";
import { prisma } from "@flowboard/database";
import { computeWorkspaceAnalytics } from "@flowboard/shared";
import { getOrSetCache } from "../lib/cache";
import { requireAuth, requireWorkspacePermission } from "../middleware/auth";

export const analyticsRouter = Router({ mergeParams: true });

analyticsRouter.use(requireAuth);

analyticsRouter.get(
  "/:workspaceId/analytics",
  requireWorkspacePermission("workspace:read"),
  async (req: Request, res: Response, next) => {
    try {
      const { workspaceId } = req.workspaceContext!;
      const projectId = req.query.projectId ? String(req.query.projectId) : undefined;
      const daysWindow = Math.min(
        30,
        Math.max(7, Number(req.query.days) || 14)
      );

      const cacheKey = `analytics:${workspaceId}:${projectId || "all"}:${daysWindow}`;
      const analytics = await getOrSetCache(cacheKey, 30, async () => {
        const tasks = await prisma.task.findMany({
        where: {
          workspaceId,
          deletedAt: null,
          ...(projectId ? { projectId } : {}),
        },
        include: {
          assignee: { select: { id: true, name: true } },
        },
      });

        return computeWorkspaceAnalytics(
        tasks.map((t) => ({
          id: t.id,
          status: t.status,
          priority: t.priority,
          assigneeId: t.assigneeId,
          assigneeName: t.assignee?.name ?? null,
          dueDate: t.dueDate,
          createdAt: t.createdAt,
          updatedAt: t.updatedAt,
        })),
        new Date(),
          daysWindow
        );
      });

      res.json({ analytics });
    } catch (err) {
      next(err);
    }
  }
);
