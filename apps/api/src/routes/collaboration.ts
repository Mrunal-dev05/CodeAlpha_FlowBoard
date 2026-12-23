import { Router, type Request, type Response } from "express";
import { prisma } from "@flowboard/database";
import {
  confirmAttachmentSchema,
  createCommentSchema,
  extractMentionHandles,
  requestAttachmentUploadSchema,
  updateCommentSchema,
  validateAttachmentPolicy,
} from "@flowboard/shared";
import {
  buildStorageKey,
  createSupabaseSignedDownloadUrl,
  createSupabaseSignedUploadUrl,
} from "../lib/storage";
import { requireAuth, requireWorkspacePermission } from "../middleware/auth";
import { emitUserNotification, emitWorkspaceEvent } from "../realtime/socket";

export const collaborationRouter = Router({ mergeParams: true });

collaborationRouter.use(requireAuth);

// ==================== THREADED COMMENTS & @MENTIONS ====================

collaborationRouter.get(
  "/:workspaceId/tasks/:taskId/comments",
  requireWorkspacePermission("task:read"),
  async (req: Request, res: Response, next) => {
    try {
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

      const comments = await prisma.comment.findMany({
        where: { taskId, parentId: null, deletedAt: null },
        include: {
          author: { select: { id: true, name: true, avatarUrl: true } },
          replies: {
            where: { deletedAt: null },
            include: {
              author: { select: { id: true, name: true, avatarUrl: true } },
            },
            orderBy: { createdAt: "asc" },
          },
        },
        orderBy: { createdAt: "asc" },
      });

      res.json({ comments });
    } catch (err) {
      next(err);
    }
  }
);

collaborationRouter.post(
  "/:workspaceId/tasks/:taskId/comments",
  requireWorkspacePermission("comment:write"),
  async (req: Request, res: Response, next) => {
    try {
      const input = createCommentSchema.parse(req.body);
      const { workspaceId } = req.workspaceContext!;
      const taskId = String(req.params.taskId);

      const task = await prisma.task.findFirst({
        where: { id: taskId, workspaceId, deletedAt: null },
        select: { id: true, title: true, projectId: true },
      });
      if (!task) {
        res.status(404).json({ error: "Task not found" });
        return;
      }

      // Resolve @mentions against current workspace members
      const handles = extractMentionHandles(input.body);
      let mentionedUsers: Array<{ id: string; name: string }> = [];
      if (handles.length > 0) {
        const members = await prisma.workspaceMember.findMany({
          where: { workspaceId },
          include: { user: { select: { id: true, name: true, email: true } } },
        });
        mentionedUsers = members
          .map((m) => m.user)
          .filter((u) => {
            if (u.id === req.user!.id) return false;
            const localPart = u.email.split("@")[0].toLowerCase();
            const compactName = u.name.toLowerCase().replace(/\s+/g, "");
            return handles.some(
              (h) => h === localPart || h === compactName || u.name.toLowerCase().startsWith(h)
            );
          })
          .map((u) => ({ id: u.id, name: u.name }));
      }

      if (input.parentId) {
        const parent = await prisma.comment.findFirst({
          where: {
            id: input.parentId,
            taskId,
            deletedAt: null,
          },
          select: { id: true },
        });
        if (!parent) {
          res.status(404).json({ error: "Reply target not found on this task" });
          return;
        }
      }

      const mentionIds = mentionedUsers.map((u) => u.id);

      const comment = await prisma.$transaction(async (tx) => {
        const created = await tx.comment.create({
          data: {
            taskId,
            authorId: req.user!.id,
            parentId: input.parentId ?? null,
            body: input.body,
            mentionIds,
          },
          include: {
            author: { select: { id: true, name: true, avatarUrl: true } },
            replies: true,
          },
        });

        await tx.activityLog.create({
          data: {
            workspaceId,
            actorId: req.user!.id,
            action: "COMMENT_CREATED",
            resourceType: "Comment",
            resourceId: created.id,
            metadata: { taskId, taskTitle: task.title, mentionCount: mentionIds.length },
          },
        });

        if (mentionIds.length > 0) {
          for (const targetUserId of mentionIds) {
            const notif = await tx.notification.create({
              data: {
                workspaceId,
                userId: targetUserId,
                type: "MENTION",
                title: `${req.user!.name} mentioned you`,
                body: `On "${task.title}": ${input.body.slice(0, 140)}`,
                resourceUrl: `/tasks/${taskId}`,
              },
            });
            emitUserNotification(targetUserId, notif);
          }
        }

        return created;
      });

      emitWorkspaceEvent(workspaceId, "comment:created", { taskId, comment });
      res.status(201).json({ comment });
    } catch (err) {
      next(err);
    }
  }
);

collaborationRouter.patch(
  "/:workspaceId/tasks/:taskId/comments/:commentId",
  requireWorkspacePermission("comment:write"),
  async (req: Request, res: Response, next) => {
    try {
      const { body } = updateCommentSchema.parse(req.body);
      const commentId = String(req.params.commentId);
      const taskId = String(req.params.taskId);
      const { workspaceId } = req.workspaceContext!;

      const existing = await prisma.comment.findFirst({
        where: {
          id: commentId,
          taskId,
          authorId: req.user!.id,
          deletedAt: null,
          task: { workspaceId, deletedAt: null },
        },
        select: { id: true },
      });
      if (!existing) {
        res.status(404).json({ error: "Comment not found or not editable by you" });
        return;
      }

      const comment = await prisma.comment.update({
        where: { id: commentId },
        data: { body },
        include: { author: { select: { id: true, name: true, avatarUrl: true } } },
      });
      res.json({ comment });
    } catch (err) {
      next(err);
    }
  }
);

collaborationRouter.delete(
  "/:workspaceId/tasks/:taskId/comments/:commentId",
  requireWorkspacePermission("comment:write"),
  async (req: Request, res: Response, next) => {
    try {
      const commentId = String(req.params.commentId);
      const taskId = String(req.params.taskId);
      const { workspaceId, role } = req.workspaceContext!;
      const isModerator = role === "OWNER" || role === "ADMIN";

      const result = await prisma.comment.updateMany({
        where: {
          id: commentId,
          taskId,
          deletedAt: null,
          task: { workspaceId, deletedAt: null },
          ...(isModerator ? {} : { authorId: req.user!.id }),
        },
        data: { deletedAt: new Date() },
      });
      if (result.count === 0) {
        res.status(404).json({ error: "Comment not found or forbidden" });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

// ==================== SIGNED-URL ATTACHMENTS ====================

collaborationRouter.post(
  "/:workspaceId/tasks/:taskId/attachments/presign",
  requireWorkspacePermission("task:write"),
  async (req: Request, res: Response, next) => {
    try {
      const input = requestAttachmentUploadSchema.parse(req.body);
      const policy = validateAttachmentPolicy(input.mimeType, input.sizeBytes);
      if (!policy.ok) {
        res.status(400).json({ error: policy.reason });
        return;
      }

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

      const storageKey = buildStorageKey(workspaceId, taskId, input.fileName);
      const signed = await createSupabaseSignedUploadUrl(storageKey);
      res.json({
        storageKey,
        uploadUrl: signed.uploadUrl,
        expiresIn: signed.expiresIn,
      });
    } catch (err) {
      next(err);
    }
  }
);

collaborationRouter.post(
  "/:workspaceId/tasks/:taskId/attachments",
  requireWorkspacePermission("task:write"),
  async (req: Request, res: Response, next) => {
    try {
      const input = confirmAttachmentSchema.parse(req.body);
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
      if (!input.storageKey.startsWith(`workspaces/${workspaceId}/tasks/${taskId}/`)) {
        res.status(403).json({ error: "Storage key does not match workspace/task scope" });
        return;
      }

      // A signed download URL can only be minted once the object exists in the private bucket.
      await createSupabaseSignedDownloadUrl(input.storageKey, 300);
      const attachment = await prisma.attachment.create({
        data: {
          taskId,
          uploaderId: req.user!.id,
          fileName: input.fileName,
          mimeType: input.mimeType,
          sizeBytes: input.sizeBytes,
          storageKey: input.storageKey,
        },
        include: { uploader: { select: { id: true, name: true } } },
      });

      emitWorkspaceEvent(workspaceId, "attachment:created", { taskId, attachment });
      res.status(201).json({ attachment });
    } catch (err) {
      next(err);
    }
  }
);

collaborationRouter.get(
  "/:workspaceId/tasks/:taskId/attachments",
  requireWorkspacePermission("task:read"),
  async (req: Request, res: Response, next) => {
    try {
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
      const attachments = await prisma.attachment.findMany({
        where: { taskId, task: { workspaceId, deletedAt: null } },
        include: { uploader: { select: { id: true, name: true } } },
        orderBy: { createdAt: "desc" },
      });
      res.json({ attachments });
    } catch (err) {
      next(err);
    }
  }
);

collaborationRouter.get(
  "/:workspaceId/tasks/:taskId/attachments/:attachmentId/download-url",
  requireWorkspacePermission("task:read"),
  async (req: Request, res: Response, next) => {
    try {
      const { workspaceId } = req.workspaceContext!;
      const taskId = String(req.params.taskId);
      const attachmentId = String(req.params.attachmentId);
      const attachment = await prisma.attachment.findFirst({
        where: {
          id: attachmentId,
          taskId,
          task: { workspaceId, deletedAt: null },
        },
      });
      if (!attachment) {
        res.status(404).json({ error: "Attachment not found" });
        return;
      }
      const downloadUrl = await createSupabaseSignedDownloadUrl(
        attachment.storageKey,
        300
      );
      res.json({
        fileName: attachment.fileName,
        downloadUrl,
        expiresIn: 300,
      });
    } catch (err) {
      next(err);
    }
  }
);

// ==================== NOTIFICATIONS & ACTIVITY FEED ====================

collaborationRouter.get(
  "/:workspaceId/notifications",
  requireWorkspacePermission("workspace:read"),
  async (req: Request, res: Response, next) => {
    try {
      const { workspaceId } = req.workspaceContext!;
      const notifications = await prisma.notification.findMany({
        where: { workspaceId, userId: req.user!.id },
        orderBy: { createdAt: "desc" },
        take: 40,
      });
      const unreadCount = notifications.filter((n) => !n.isRead).length;
      res.json({ notifications, unreadCount });
    } catch (err) {
      next(err);
    }
  }
);

collaborationRouter.patch(
  "/:workspaceId/notifications/:notificationId/read",
  requireWorkspacePermission("workspace:read"),
  async (req: Request, res: Response, next) => {
    try {
      const { workspaceId } = req.workspaceContext!;
      const notificationId = String(req.params.notificationId);
      await prisma.notification.updateMany({
        where: { id: notificationId, workspaceId, userId: req.user!.id },
        data: { isRead: true },
      });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

collaborationRouter.post(
  "/:workspaceId/notifications/read-all",
  requireWorkspacePermission("workspace:read"),
  async (req: Request, res: Response, next) => {
    try {
      const { workspaceId } = req.workspaceContext!;
      await prisma.notification.updateMany({
        where: { workspaceId, userId: req.user!.id, isRead: false },
        data: { isRead: true },
      });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

collaborationRouter.get(
  "/:workspaceId/activity",
  requireWorkspacePermission("workspace:read"),
  async (req: Request, res: Response, next) => {
    try {
      const { workspaceId } = req.workspaceContext!;
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));
      const activities = await prisma.activityLog.findMany({
        where: { workspaceId },
        include: {
          actor: { select: { id: true, name: true, avatarUrl: true } },
        },
        orderBy: { createdAt: "desc" },
        take: limit,
      });
      res.json({ activities });
    } catch (err) {
      next(err);
    }
  }
);
