import { Router, type Request, type Response } from "express";
import { prisma } from "@flowboard/database";
import {
  createLabelSchema,
  createMilestoneSchema,
  createProjectSchema,
  updateMilestoneSchema,
  updateProjectSchema,
} from "@flowboard/shared";
import { requireAuth, requireWorkspacePermission } from "../middleware/auth";

export const projectsRouter = Router({ mergeParams: true });

projectsRouter.use(requireAuth);

async function canAccessProject(
  workspaceId: string,
  projectId: string,
  userId: string,
  workspaceRole: string
): Promise<boolean> {
  const project = await prisma.project.findFirst({
    where: { id: projectId, workspaceId, deletedAt: null },
    select: {
      visibility: true,
      members: { where: { userId }, select: { id: true } },
    },
  });
  if (!project) return false;
  if (project.visibility === "WORKSPACE") return true;
  if (workspaceRole === "OWNER" || workspaceRole === "ADMIN") return true;
  return project.members.length > 0;
}

projectsRouter.get(
  "/:workspaceId/projects",
  requireWorkspacePermission("workspace:read"),
  async (req: Request, res: Response, next) => {
    try {
      const { workspaceId, role } = req.workspaceContext!;
      const userId = req.user!.id;
      const isPrivileged = role === "OWNER" || role === "ADMIN";

      const projects = await prisma.project.findMany({
        where: {
          workspaceId,
          deletedAt: null,
          ...(isPrivileged
            ? {}
            : {
                OR: [
                  { visibility: "WORKSPACE" },
                  { members: { some: { userId } } },
                ],
              }),
        },
        include: {
          manager: { select: { id: true, name: true, avatarUrl: true } },
          _count: { select: { tasks: true, milestones: true, members: true } },
        },
        orderBy: { createdAt: "desc" },
      });

      res.json({ projects });
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.post(
  "/:workspaceId/projects",
  requireWorkspacePermission("project:create"),
  async (req: Request, res: Response, next) => {
    try {
      const input = createProjectSchema.parse(req.body);
      const { workspaceId } = req.workspaceContext!;

      const project = await prisma.$transaction(async (tx) => {
        const created = await tx.project.create({
          data: {
            workspaceId,
            name: input.name,
            description: input.description,
            category: input.category,
            color: input.color,
            visibility: input.visibility,
            status: input.status,
            priority: input.priority,
            deadline: input.deadline ? new Date(input.deadline) : null,
            customStatuses: input.customStatuses ?? [
              "Backlog",
              "In Progress",
              "In Review",
              "Done",
            ],
            managerId: req.user!.id,
            members: {
              create: { userId: req.user!.id, role: "PROJECT_MANAGER" },
            },
          },
        });

        await tx.activityLog.create({
          data: {
            workspaceId,
            actorId: req.user!.id,
            resourceType: "PROJECT",
            resourceId: created.id,
            action: "PROJECT_CREATED",
            metadata: { name: created.name, visibility: created.visibility },
          },
        });

        return created;
      });

      res.status(201).json({ project });
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.get(
  "/:workspaceId/projects/:projectId",
  requireWorkspacePermission("workspace:read"),
  async (req: Request, res: Response, next) => {
    try {
      const { workspaceId, role } = req.workspaceContext!;
      const projectId = String(req.params.projectId);

      const allowed = await canAccessProject(
        workspaceId,
        projectId,
        req.user!.id,
        role
      );
      if (!allowed) {
        res.status(403).json({ error: "Access denied to this project" });
        return;
      }

      const project = await prisma.project.findFirst({
        where: { id: projectId, workspaceId, deletedAt: null },
        include: {
          manager: { select: { id: true, name: true, email: true, avatarUrl: true } },
          milestones: { orderBy: { dueDate: "asc" } },
          members: {
            include: {
              user: { select: { id: true, name: true, email: true, avatarUrl: true } },
            },
          },
          tasks: {
            where: { deletedAt: null },
            include: {
              assignee: { select: { id: true, name: true, avatarUrl: true } },
              milestone: { select: { id: true, title: true } },
              subtasks: { orderBy: { position: "asc" } },
              labels: { include: { label: true } },
              blockedBy: {
                include: {
                  blocker: { select: { id: true, title: true, status: true } },
                },
              },
              timeEntries: { select: { id: true, minutes: true } },
            },
            orderBy: [{ status: "asc" }, { position: "asc" }],
          },
        },
      });

      if (!project) {
        res.status(404).json({ error: "Project not found" });
        return;
      }

      res.json({ project });
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.patch(
  "/:workspaceId/projects/:projectId",
  requireWorkspacePermission("project:update"),
  async (req: Request, res: Response, next) => {
    try {
      const input = updateProjectSchema.parse(req.body);
      const { workspaceId } = req.workspaceContext!;
      const projectId = String(req.params.projectId);

      const existing = await prisma.project.findFirst({
        where: { id: projectId, workspaceId, deletedAt: null },
        select: { id: true },
      });
      if (!existing) {
        res.status(404).json({ error: "Project not found" });
        return;
      }

      const project = await prisma.project.update({
        where: { id: projectId },
        data: {
          ...input,
          deadline:
            input.deadline === undefined
              ? undefined
              : input.deadline
                ? new Date(input.deadline)
                : null,
        },
      });

      res.json({ project });
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.delete(
  "/:workspaceId/projects/:projectId",
  requireWorkspacePermission("project:delete"),
  async (req: Request, res: Response, next) => {
    try {
      const { workspaceId } = req.workspaceContext!;
      const projectId = String(req.params.projectId);

      const result = await prisma.project.updateMany({
        where: { id: projectId, workspaceId, deletedAt: null },
        data: { deletedAt: new Date() },
      });
      if (result.count === 0) {
        res.status(404).json({ error: "Project not found" });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

// ==================== MILESTONES ====================

projectsRouter.post(
  "/:workspaceId/projects/:projectId/milestones",
  requireWorkspacePermission("project:update"),
  async (req: Request, res: Response, next) => {
    try {
      const input = createMilestoneSchema.parse(req.body);
      const { workspaceId } = req.workspaceContext!;
      const projectId = String(req.params.projectId);

      const project = await prisma.project.findFirst({
        where: { id: projectId, workspaceId, deletedAt: null },
        select: { id: true },
      });
      if (!project) {
        res.status(404).json({ error: "Project not found" });
        return;
      }

      const milestone = await prisma.milestone.create({
        data: {
          projectId,
          title: input.title,
          description: input.description,
          status: input.status,
          dueDate: input.dueDate ? new Date(input.dueDate) : null,
        },
      });
      res.status(201).json({ milestone });
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.patch(
  "/:workspaceId/projects/:projectId/milestones/:milestoneId",
  requireWorkspacePermission("project:update"),
  async (req: Request, res: Response, next) => {
    try {
      const input = updateMilestoneSchema.parse(req.body);
      const { workspaceId } = req.workspaceContext!;
      const projectId = String(req.params.projectId);
      const milestoneId = String(req.params.milestoneId);

      const milestone = await prisma.milestone.findFirst({
        where: { id: milestoneId, projectId, project: { workspaceId, deletedAt: null } },
        select: { id: true },
      });
      if (!milestone) {
        res.status(404).json({ error: "Milestone not found" });
        return;
      }

      const updated = await prisma.milestone.update({
        where: { id: milestoneId },
        data: {
          ...input,
          dueDate:
            input.dueDate === undefined
              ? undefined
              : input.dueDate
                ? new Date(input.dueDate)
                : null,
        },
      });
      res.json({ milestone: updated });
    } catch (err) {
      next(err);
    }
  }
);

// ==================== WORKSPACE LABELS ====================

projectsRouter.get(
  "/:workspaceId/labels",
  requireWorkspacePermission("workspace:read"),
  async (req: Request, res: Response, next) => {
    try {
      const labels = await prisma.label.findMany({
        where: { workspaceId: req.workspaceContext!.workspaceId },
        orderBy: { name: "asc" },
      });
      res.json({ labels });
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.post(
  "/:workspaceId/labels",
  requireWorkspacePermission("task:write"),
  async (req: Request, res: Response, next) => {
    try {
      const input = createLabelSchema.parse(req.body);
      const label = await prisma.label.create({
        data: {
          workspaceId: req.workspaceContext!.workspaceId,
          name: input.name,
          color: input.color,
        },
      });
      res.status(201).json({ label });
    } catch (err) {
      next(err);
    }
  }
);
