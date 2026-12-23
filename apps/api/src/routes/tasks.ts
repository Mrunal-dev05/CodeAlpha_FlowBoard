import { Router, type Request, type Response } from "express";
import { prisma } from "@flowboard/database";
import {
  computeKanbanPosition,
  createDependencySchema,
  createSubtaskSchema,
  createTaskSchema,
  createTimeEntrySchema,
  reorderTaskSchema,
  updateSubtaskSchema,
  updateTaskSchema,
  wouldCreateDependencyCycle,
} from "@flowboard/shared";
import { requireAuth, requireWorkspacePermission } from "../middleware/auth";

export const tasksRouter = Router({ mergeParams: true });

tasksRouter.use(requireAuth);

const TASK_INCLUDE = {
  assignee: { select: { id: true, name: true, avatarUrl: true } },
  creator: { select: { id: true, name: true } },
  milestone: { select: { id: true, title: true } },
  subtasks: { orderBy: { position: "asc" as const } },
  labels: { include: { label: true } },
  blockedBy: {
    include: {
      blocker: { select: { id: true, title: true, status: true } },
    },
  },
  timeEntries: {
    include: { user: { select: { id: true, name: true } } },
    orderBy: { startedAt: "desc" as const },
  },
};

tasksRouter.get(
  "/:workspaceId/tasks",
  requireWorkspacePermission("task:read"),
  async (req: Request, res: Response, next) => {
    try {
      const { workspaceId } = req.workspaceContext!;
      const { projectId, status, priority, assigneeId, milestoneId, search } =
        req.query;

      const tasks = await prisma.task.findMany({
        where: {
          workspaceId,
          deletedAt: null,
          ...(projectId ? { projectId: String(projectId) } : {}),
          ...(status ? { status: String(status) } : {}),
          ...(priority ? { priority: String(priority) as never } : {}),
          ...(assigneeId ? { assigneeId: String(assigneeId) } : {}),
          ...(milestoneId ? { milestoneId: String(milestoneId) } : {}),
          ...(search
            ? {
                OR: [
                  { title: { contains: String(search), mode: "insensitive" } },
                  {
                    description: {
                      contains: String(search),
                      mode: "insensitive",
                    },
                  },
                ],
              }
            : {}),
        },
        include: TASK_INCLUDE,
        orderBy: [{ status: "asc" }, { position: "asc" }],
      });

      res.json({ tasks });
    } catch (err) {
      next(err);
    }
  }
);

tasksRouter.post(
  "/:workspaceId/tasks",
  requireWorkspacePermission("task:write"),
  async (req: Request, res: Response, next) => {
    try {
      const input = createTaskSchema.parse(req.body);
      const { workspaceId } = req.workspaceContext!;

      const project = await prisma.project.findFirst({
        where: { id: input.projectId, workspaceId, deletedAt: null },
        select: { id: true },
      });
      if (!project) {
        res.status(404).json({ error: "Project not found in this workspace" });
        return;
      }

      const lastInColumn = await prisma.task.findFirst({
        where: {
          workspaceId,
          projectId: input.projectId,
          status: input.status,
          deletedAt: null,
        },
        orderBy: { position: "desc" },
        select: { position: true },
      });
      const position = computeKanbanPosition(lastInColumn?.position, null);

      const task = await prisma.$transaction(async (tx) => {
        const created = await tx.task.create({
          data: {
            workspaceId,
            projectId: input.projectId,
            milestoneId: input.milestoneId ?? null,
            title: input.title,
            description: input.description,
            status: input.status,
            priority: input.priority,
            position,
            assigneeId: input.assigneeId ?? null,
            creatorId: req.user!.id,
            tags: input.tags,
            startDate: input.startDate ? new Date(input.startDate) : null,
            dueDate: input.dueDate ? new Date(input.dueDate) : null,
            estimatedMinutes: input.estimatedMinutes ?? null,
            labels: input.labelIds.length
              ? {
                  create: input.labelIds.map((labelId) => ({ labelId })),
                }
              : undefined,
          },
          include: TASK_INCLUDE,
        });

        await tx.activityLog.create({
          data: {
            workspaceId,
            actorId: req.user!.id,
            resourceType: "TASK",
            resourceId: created.id,
            action: "TASK_CREATED",
            metadata: {
              projectId: created.projectId,
              title: created.title,
              status: created.status,
            },
          },
        });

        return created;
      });

      res.status(201).json({ task });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * Optimistic Concurrency Control (OCC):
 * Clients must supply expectedVersion. If another user modified the task,
 * responds with HTTP 409 Conflict and the latest serverTask snapshot.
 */
tasksRouter.patch(
  "/:workspaceId/tasks/:taskId",
  requireWorkspacePermission("task:write"),
  async (req: Request, res: Response, next) => {
    try {
      const input = updateTaskSchema.parse(req.body);
      const { workspaceId } = req.workspaceContext!;
      const taskId = String(req.params.taskId);
      const { expectedVersion, ...fields } = input;

      const updatedCount = await prisma.task.updateMany({
        where: {
          id: taskId,
          workspaceId,
          deletedAt: null,
          version: expectedVersion,
        },
        data: {
          ...fields,
          startDate:
            fields.startDate === undefined
              ? undefined
              : fields.startDate
                ? new Date(fields.startDate)
                : null,
          dueDate:
            fields.dueDate === undefined
              ? undefined
              : fields.dueDate
                ? new Date(fields.dueDate)
                : null,
          version: { increment: 1 },
        },
      });

      if (updatedCount.count === 0) {
        const current = await prisma.task.findFirst({
          where: { id: taskId, workspaceId, deletedAt: null },
          include: TASK_INCLUDE,
        });
        if (!current) {
          res.status(404).json({ error: "Task not found" });
          return;
        }
        res.status(409).json({
          code: "VERSION_CONFLICT",
          error:
            "This task was updated by another teammate. Review the latest version before saving.",
          serverTask: current,
        });
        return;
      }

      const task = await prisma.task.findUnique({
        where: { id: taskId },
        include: TASK_INCLUDE,
      });

      await prisma.activityLog.create({
        data: {
          workspaceId,
          actorId: req.user!.id,
          resourceType: "TASK",
          resourceId: taskId,
          action: "TASK_UPDATED",
          metadata: { changedFields: Object.keys(fields), newVersion: task?.version },
        },
      });

      res.json({ task });
    } catch (err) {
      next(err);
    }
  }
);

tasksRouter.post(
  "/:workspaceId/tasks/:taskId/reorder",
  requireWorkspacePermission("task:write"),
  async (req: Request, res: Response, next) => {
    try {
      const { expectedVersion, status, position } = reorderTaskSchema.parse(
        req.body
      );
      const { workspaceId } = req.workspaceContext!;
      const taskId = String(req.params.taskId);

      const updatedCount = await prisma.task.updateMany({
        where: {
          id: taskId,
          workspaceId,
          deletedAt: null,
          version: expectedVersion,
        },
        data: {
          status,
          position,
          version: { increment: 1 },
        },
      });

      if (updatedCount.count === 0) {
        const current = await prisma.task.findFirst({
          where: { id: taskId, workspaceId, deletedAt: null },
          include: TASK_INCLUDE,
        });
        if (!current) {
          res.status(404).json({ error: "Task not found" });
          return;
        }
        res.status(409).json({
          code: "VERSION_CONFLICT",
          error: "Task order changed concurrently; refreshed latest board state.",
          serverTask: current,
        });
        return;
      }

      const task = await prisma.task.findUnique({
        where: { id: taskId },
        include: TASK_INCLUDE,
      });
      res.json({ task });
    } catch (err) {
      next(err);
    }
  }
);

tasksRouter.delete(
  "/:workspaceId/tasks/:taskId",
  requireWorkspacePermission("task:delete"),
  async (req: Request, res: Response, next) => {
    try {
      const { workspaceId } = req.workspaceContext!;
      const taskId = String(req.params.taskId);

      const result = await prisma.task.updateMany({
        where: { id: taskId, workspaceId, deletedAt: null },
        data: { deletedAt: new Date() },
      });
      if (result.count === 0) {
        res.status(404).json({ error: "Task not found" });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

// ==================== SUBTASKS ====================

tasksRouter.post(
  "/:workspaceId/tasks/:taskId/subtasks",
  requireWorkspacePermission("task:write"),
  async (req: Request, res: Response, next) => {
    try {
      const { title } = createSubtaskSchema.parse(req.body);
      const { workspaceId } = req.workspaceContext!;
      const taskId = String(req.params.taskId);

      const parent = await prisma.task.findFirst({
        where: { id: taskId, workspaceId, deletedAt: null },
        select: { id: true, _count: { select: { subtasks: true } } },
      });
      if (!parent) {
        res.status(404).json({ error: "Task not found" });
        return;
      }

      const subtask = await prisma.subtask.create({
        data: {
          taskId,
          title,
          position: parent._count.subtasks,
        },
      });
      res.status(201).json({ subtask });
    } catch (err) {
      next(err);
    }
  }
);

tasksRouter.patch(
  "/:workspaceId/tasks/:taskId/subtasks/:subtaskId",
  requireWorkspacePermission("task:write"),
  async (req: Request, res: Response, next) => {
    try {
      const input = updateSubtaskSchema.parse(req.body);
      const { workspaceId } = req.workspaceContext!;
      const taskId = String(req.params.taskId);
      const subtaskId = String(req.params.subtaskId);

      const existing = await prisma.subtask.findFirst({
        where: { id: subtaskId, taskId, task: { workspaceId, deletedAt: null } },
        select: { id: true },
      });
      if (!existing) {
        res.status(404).json({ error: "Subtask not found" });
        return;
      }

      const subtask = await prisma.subtask.update({
        where: { id: subtaskId },
        data: input,
      });
      res.json({ subtask });
    } catch (err) {
      next(err);
    }
  }
);

tasksRouter.delete(
  "/:workspaceId/tasks/:taskId/subtasks/:subtaskId",
  requireWorkspacePermission("task:write"),
  async (req: Request, res: Response, next) => {
    try {
      const { workspaceId } = req.workspaceContext!;
      const taskId = String(req.params.taskId);
      const subtaskId = String(req.params.subtaskId);

      const deleted = await prisma.subtask.deleteMany({
        where: { id: subtaskId, taskId, task: { workspaceId, deletedAt: null } },
      });
      if (deleted.count === 0) {
        res.status(404).json({ error: "Subtask not found" });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

// ==================== DEPENDENCIES (CYCLE-SAFE) ====================

tasksRouter.post(
  "/:workspaceId/tasks/:taskId/dependencies",
  requireWorkspacePermission("task:write"),
  async (req: Request, res: Response, next) => {
    try {
      const { blockerId } = createDependencySchema.parse(req.body);
      const { workspaceId } = req.workspaceContext!;
      const taskId = String(req.params.taskId);

      const [task, blocker] = await Promise.all([
        prisma.task.findFirst({
          where: { id: taskId, workspaceId, deletedAt: null },
          select: { id: true, projectId: true },
        }),
        prisma.task.findFirst({
          where: { id: blockerId, workspaceId, deletedAt: null },
          select: { id: true, projectId: true },
        }),
      ]);

      if (!task || !blocker) {
        res.status(404).json({ error: "Task or blocker not found in workspace" });
        return;
      }

      const existingEdges = await prisma.taskDependency.findMany({
        where: { task: { workspaceId, projectId: task.projectId } },
        select: { taskId: true, blockerId: true },
      });

      if (wouldCreateDependencyCycle(existingEdges, taskId, blockerId)) {
        res.status(400).json({
          code: "CIRCULAR_DEPENDENCY",
          error: "Adding this dependency would create a circular blocker loop.",
        });
        return;
      }

      const dependency = await prisma.taskDependency.create({
        data: { taskId, blockerId },
        include: {
          blocker: { select: { id: true, title: true, status: true } },
        },
      });
      res.status(201).json({ dependency });
    } catch (err) {
      next(err);
    }
  }
);

tasksRouter.delete(
  "/:workspaceId/tasks/:taskId/dependencies/:blockerId",
  requireWorkspacePermission("task:write"),
  async (req: Request, res: Response, next) => {
    try {
      const { workspaceId } = req.workspaceContext!;
      const taskId = String(req.params.taskId);
      const blockerId = String(req.params.blockerId);

      await prisma.taskDependency.deleteMany({
        where: { taskId, blockerId, task: { workspaceId } },
      });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

// ==================== TIME TRACKING ====================

tasksRouter.post(
  "/:workspaceId/tasks/:taskId/time-entries",
  requireWorkspacePermission("task:write"),
  async (req: Request, res: Response, next) => {
    try {
      const input = createTimeEntrySchema.parse(req.body);
      const { workspaceId } = req.workspaceContext!;
      const taskId = String(req.params.taskId);

      const task = await prisma.task.findFirst({
        where: { id: taskId, workspaceId, deletedAt: null },
        select: { id: true },
      });
      if (!task) {
        res.status(404).json({ error: "Task not found" });
        return;
      }

      const entry = await prisma.timeEntry.create({
        data: {
          taskId,
          userId: req.user!.id,
          minutes: input.minutes,
          note: input.note,
          startedAt: input.loggedAt ? new Date(input.loggedAt) : new Date(),
        },
        include: { user: { select: { id: true, name: true } } },
      });
      res.status(201).json({ timeEntry: entry });
    } catch (err) {
      next(err);
    }
  }
);
