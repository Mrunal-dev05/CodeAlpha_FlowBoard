import { Router, type Request, type Response } from "express";
import { prisma } from "@flowboard/database";
import {
  createAutomationSchema,
  dispatchAutomationEventSchema,
  updateAutomationSchema,
} from "@flowboard/shared";
import { requireAuth, requireWorkspacePermission } from "../middleware/auth";
import { enqueueAutomationEvent } from "../workers/automation-worker";

export const automationsRouter = Router({ mergeParams: true });

automationsRouter.use(requireAuth);

automationsRouter.get(
  "/:workspaceId/automations",
  requireWorkspacePermission("workspace:read"),
  async (req: Request, res: Response, next) => {
    try {
      const { workspaceId } = req.workspaceContext!;
      const automations = await prisma.automation.findMany({
        where: { workspaceId },
        include: {
          project: { select: { id: true, name: true } },
          executions: {
            orderBy: { executedAt: "desc" },
            take: 5,
          },
        },
        orderBy: { createdAt: "desc" },
      });
      res.json({ automations });
    } catch (err) {
      next(err);
    }
  }
);

automationsRouter.post(
  "/:workspaceId/automations",
  requireWorkspacePermission("automation:manage"),
  async (req: Request, res: Response, next) => {
    try {
      const input = createAutomationSchema.parse(req.body);
      const { workspaceId } = req.workspaceContext!;

      const automation = await prisma.automation.create({
        data: {
          workspaceId,
          projectId: input.projectId ?? null,
          name: input.name,
          enabled: input.enabled,
          trigger: input.trigger,
          conditions: input.conditions as never,
          action: input.action,
          actionConfig: input.actionConfig as never,
        },
      });

      await prisma.activityLog.create({
        data: {
          workspaceId,
          actorId: req.user!.id,
          action: "AUTOMATION_CREATED",
          resourceType: "Automation",
          resourceId: automation.id,
          metadata: { name: automation.name, trigger: automation.trigger },
        },
      });

      res.status(201).json({ automation });
    } catch (err) {
      next(err);
    }
  }
);

automationsRouter.patch(
  "/:workspaceId/automations/:automationId",
  requireWorkspacePermission("automation:manage"),
  async (req: Request, res: Response, next) => {
    try {
      const input = updateAutomationSchema.parse(req.body);
      const { workspaceId } = req.workspaceContext!;
      const automationId = String(req.params.automationId);

      const existing = await prisma.automation.findFirst({
        where: { id: automationId, workspaceId },
        select: { id: true },
      });
      if (!existing) {
        res.status(404).json({ error: "Automation rule not found" });
        return;
      }

      const automation = await prisma.automation.update({
        where: { id: automationId },
        data: {
          ...input,
          conditions: input.conditions as never,
          actionConfig: input.actionConfig as never,
        },
      });
      res.json({ automation });
    } catch (err) {
      next(err);
    }
  }
);

automationsRouter.delete(
  "/:workspaceId/automations/:automationId",
  requireWorkspacePermission("automation:manage"),
  async (req: Request, res: Response, next) => {
    try {
      const { workspaceId } = req.workspaceContext!;
      const automationId = String(req.params.automationId);

      const deleted = await prisma.automation.deleteMany({
        where: { id: automationId, workspaceId },
      });
      if (deleted.count === 0) {
        res.status(404).json({ error: "Automation rule not found" });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

automationsRouter.post(
  "/:workspaceId/automations/dispatch",
  requireWorkspacePermission("automation:manage"),
  async (req: Request, res: Response, next) => {
    try {
      const input = dispatchAutomationEventSchema.parse(req.body);
      const { workspaceId } = req.workspaceContext!;
      const eventBucket = new Date().toISOString().slice(0, 13); // hourly idempotency bucket

      const outcome = await enqueueAutomationEvent({
        workspaceId,
        projectId: input.projectId,
        trigger: input.trigger,
        resourceId: input.resourceId,
        eventBucket,
        payload: input.payload,
      });

      res.status(202).json({ ok: true, ...outcome });
    } catch (err) {
      next(err);
    }
  }
);
