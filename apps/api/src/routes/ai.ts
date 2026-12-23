import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { prisma } from "@flowboard/database";
import {
  aiChatSchema,
  approveProposedTasksSchema,
  computeKanbanPosition,
  evaluateProjectRisk,
  meetingNotesRequestSchema,
  proposedTaskSchema,
  taskBreakdownRequestSchema,
  weeklyReportRequestSchema,
} from "@flowboard/shared";
import { isGeminiConfigured } from "../config/env";
import { GeminiNotConfiguredError, generateGeminiContent } from "../lib/gemini";
import { requireAuth, requireWorkspacePermission } from "../middleware/auth";
import { emitWorkspaceEvent } from "../realtime/socket";

export const aiRouter = Router({ mergeParams: true });

aiRouter.use(requireAuth);

const proposedTasksArraySchema = z.object({
  tasks: z.array(proposedTaskSchema).min(1).max(20),
});

function buildProjectContextSummary(
  tasks: Array<{
    id: string;
    title: string;
    status: string;
    priority: string;
    dueDate: Date | null;
    assignee: { name: string } | null;
  }>,
  milestones: Array<{ id: string; title: string; status: string; dueDate: Date | null }>
): string {
  const taskLines = tasks.slice(0, 60).map((t) => {
    const due = t.dueDate ? t.dueDate.toISOString().slice(0, 10) : "none";
    const owner = t.assignee?.name ?? "Unassigned";
    return `- [Task:${t.id}] "${t.title}" | status=${t.status} | priority=${t.priority} | owner=${owner} | due=${due}`;
  });
  const msLines = milestones.map(
    (m) =>
      `- [Milestone:${m.id}] "${m.title}" | status=${m.status} | due=${
        m.dueDate ? m.dueDate.toISOString().slice(0, 10) : "none"
      }`
  );
  return `MILESTONES:\n${msLines.join("\n") || "None"}\n\nTASKS:\n${taskLines.join("\n") || "None"}`;
}

// ==================== DETERMINISTIC RISK INTELLIGENCE ====================

aiRouter.get(
  "/:workspaceId/ai/projects/:projectId/risk",
  requireWorkspacePermission("workspace:read"),
  async (req: Request, res: Response, next) => {
    try {
      const { workspaceId } = req.workspaceContext!;
      const projectId = String(req.params.projectId);

      const project = await prisma.project.findFirst({
        where: { id: projectId, workspaceId, deletedAt: null },
        include: {
          milestones: true,
          tasks: {
            where: { deletedAt: null },
            include: {
              blockedBy: {
                include: { blocker: { select: { status: true } } },
              },
            },
          },
        },
      });

      if (!project) {
        res.status(404).json({ error: "Project not found" });
        return;
      }

      const report = evaluateProjectRisk({
        tasks: project.tasks.map((t) => ({
          id: t.id,
          title: t.title,
          status: t.status,
          priority: t.priority,
          assigneeId: t.assigneeId,
          dueDate: t.dueDate,
          isBlocked: t.blockedBy.some((b) => b.blocker.status !== "Done"),
        })),
        milestones: project.milestones.map((m) => ({
          id: m.id,
          title: m.title,
          status: m.status,
          dueDate: m.dueDate,
        })),
      });

      await prisma.project.update({
        where: { id: projectId },
        data: {
          riskLevel: report.riskLevel,
          riskReasons: report.reasons as never,
        },
      });

      res.json({ projectId, projectName: project.name, report });
    } catch (err) {
      next(err);
    }
  }
);

// ==================== GROUNDED AI PROJECT MANAGER CHAT ====================

aiRouter.post(
  "/:workspaceId/ai/chat",
  requireWorkspacePermission("ai:use"),
  async (req: Request, res: Response, next) => {
    try {
      const input = aiChatSchema.parse(req.body);
      const { workspaceId } = req.workspaceContext!;

      const [tasks, milestones] = await Promise.all([
        prisma.task.findMany({
          where: {
            workspaceId,
            deletedAt: null,
            ...(input.projectId ? { projectId: input.projectId } : {}),
          },
          include: { assignee: { select: { name: true } } },
          orderBy: { updatedAt: "desc" },
          take: 60,
        }),
        input.projectId
          ? prisma.milestone.findMany({
              where: { projectId: input.projectId },
              orderBy: { dueDate: "asc" },
            })
          : Promise.resolve([]),
      ]);

      const context = buildProjectContextSummary(tasks, milestones);
      const aiRes = await generateGeminiContent({
        systemInstruction:
          "You are Flowboard AI Project Manager. Answer strictly using the provided workspace tasks and milestones. Cite relevant task IDs inline using [Task:<id>]. Never invent tasks, dates, or assignees not present in the context.",
        prompt: `WORKSPACE CONTEXT:\n${context}\n\nUSER QUESTION:\n${input.message}`,
      });

      const citedTaskIds = Array.from(
        new Set(
          Array.from(aiRes.text.matchAll(/\[Task:([a-zA-Z0-9_-]+)\]/g)).map(
            (m) => m[1]
          )
        )
      ).filter((id) => tasks.some((t) => t.id === id));

      const conversation = input.conversationId
        ? await prisma.aIConversation.findFirst({
            where: { id: input.conversationId, workspaceId, userId: req.user!.id },
          })
        : null;

      const convId =
        conversation?.id ??
        (
          await prisma.aIConversation.create({
            data: {
              workspaceId,
              projectId: input.projectId ?? null,
              userId: req.user!.id,
              title: input.message.slice(0, 60),
            },
          })
        ).id;

      await prisma.$transaction([
        prisma.aIMessage.create({
          data: { conversationId: convId, role: "user", content: input.message },
        }),
        prisma.aIMessage.create({
          data: {
            conversationId: convId,
            role: "assistant",
            content: aiRes.text,
            references: citedTaskIds,
          },
        }),
        prisma.aIUsage.create({
          data: {
            workspaceId,
            userId: req.user!.id,
            feature: "chat",
            inputTokens: aiRes.inputTokens,
            outputTokens: aiRes.outputTokens,
          },
        }),
      ]);

      res.json({
        conversationId: convId,
        reply: aiRes.text,
        references: citedTaskIds,
      });
    } catch (err) {
      if (err instanceof GeminiNotConfiguredError) {
        res.status(err.status).json({ error: err.message, code: "AI_NOT_CONFIGURED" });
        return;
      }
      next(err);
    }
  }
);

// ==================== AI TASK BREAKDOWN & MEETING NOTES ====================

aiRouter.post(
  "/:workspaceId/ai/task-breakdown",
  requireWorkspacePermission("ai:use"),
  async (req: Request, res: Response, next) => {
    try {
      const input = taskBreakdownRequestSchema.parse(req.body);
      const { workspaceId } = req.workspaceContext!;

      const aiRes = await generateGeminiContent({
        jsonMode: true,
        systemInstruction:
          'Return strict JSON with shape {"tasks":[{"title":string,"description":string,"priority":"LOW"|"MEDIUM"|"HIGH"|"URGENT","estimatedMinutes":number,"suggestedSubtasks":string[]}]}. Keep tasks concrete and actionable.',
        prompt: `Break down this project goal into up to ${input.maxTasks} clear engineering/product tasks:\n${input.goal}`,
      });

      const parsed = proposedTasksArraySchema.parse(JSON.parse(aiRes.text));

      await prisma.aIUsage.create({
        data: {
          workspaceId,
          userId: req.user!.id,
          feature: "task_breakdown",
          inputTokens: aiRes.inputTokens,
          outputTokens: aiRes.outputTokens,
        },
      });

      res.json({ projectId: input.projectId, proposedTasks: parsed.tasks });
    } catch (err) {
      if (err instanceof GeminiNotConfiguredError) {
        res.status(err.status).json({ error: err.message, code: "AI_NOT_CONFIGURED" });
        return;
      }
      next(err);
    }
  }
);

aiRouter.post(
  "/:workspaceId/ai/meeting-notes",
  requireWorkspacePermission("ai:use"),
  async (req: Request, res: Response, next) => {
    try {
      const input = meetingNotesRequestSchema.parse(req.body);
      const { workspaceId } = req.workspaceContext!;

      const aiRes = await generateGeminiContent({
        jsonMode: true,
        systemInstruction:
          'Extract only concrete action items from the meeting notes. Return strict JSON with shape {"tasks":[{"title":string,"description":string,"priority":"LOW"|"MEDIUM"|"HIGH"|"URGENT","estimatedMinutes":number,"suggestedSubtasks":string[]}]}.',
        prompt: `MEETING NOTES:\n${input.notes}`,
      });

      const parsed = proposedTasksArraySchema.parse(JSON.parse(aiRes.text));

      await prisma.aIUsage.create({
        data: {
          workspaceId,
          userId: req.user!.id,
          feature: "meeting_notes",
          inputTokens: aiRes.inputTokens,
          outputTokens: aiRes.outputTokens,
        },
      });

      res.json({ projectId: input.projectId, proposedTasks: parsed.tasks });
    } catch (err) {
      if (err instanceof GeminiNotConfiguredError) {
        res.status(err.status).json({ error: err.message, code: "AI_NOT_CONFIGURED" });
        return;
      }
      next(err);
    }
  }
);

aiRouter.post(
  "/:workspaceId/ai/approve-tasks",
  requireWorkspacePermission("task:write"),
  async (req: Request, res: Response, next) => {
    try {
      const input = approveProposedTasksSchema.parse(req.body);
      const { workspaceId } = req.workspaceContext!;

      const project = await prisma.project.findFirst({
        where: { id: input.projectId, workspaceId, deletedAt: null },
        select: { id: true },
      });
      if (!project) {
        res.status(404).json({ error: "Project not found" });
        return;
      }

      const lastTask = await prisma.task.findFirst({
        where: { workspaceId, projectId: input.projectId, status: input.status, deletedAt: null },
        orderBy: { position: "desc" },
        select: { position: true },
      });
      let cursorPos = lastTask?.position ?? 0;

      const createdTasks = await prisma.$transaction(async (tx) => {
        const out = [];
        for (const t of input.tasks) {
          cursorPos = computeKanbanPosition(cursorPos, null);
          const created = await tx.task.create({
            data: {
              workspaceId,
              projectId: input.projectId,
              title: t.title,
              description: t.description,
              status: input.status,
              priority: t.priority,
              position: cursorPos,
              creatorId: req.user!.id,
              estimatedMinutes: t.estimatedMinutes ?? null,
              subtasks: t.suggestedSubtasks.length
                ? {
                    create: t.suggestedSubtasks.map((st, idx) => ({
                      title: st,
                      position: idx,
                    })),
                  }
                : undefined,
            },
            include: { subtasks: true },
          });
          out.push(created);
        }

        await tx.activityLog.create({
          data: {
            workspaceId,
            actorId: req.user!.id,
            action: "AI_TASKS_APPROVED",
            resourceType: "Project",
            resourceId: input.projectId,
            metadata: { createdCount: out.length },
          },
        });
        return out;
      });

      emitWorkspaceEvent(workspaceId, "tasks:batch_created", {
        projectId: input.projectId,
        count: createdTasks.length,
      });

      res.status(201).json({ tasks: createdTasks });
    } catch (err) {
      next(err);
    }
  }
);

// ==================== WEEKLY EXECUTIVE REPORT ====================

aiRouter.post(
  "/:workspaceId/ai/weekly-report",
  requireWorkspacePermission("workspace:read"),
  async (req: Request, res: Response, next) => {
    try {
      const input = weeklyReportRequestSchema.parse(req.body);
      const { workspaceId } = req.workspaceContext!;
      const since = new Date(Date.now() - input.daysLookback * 86400000);

      const tasks = await prisma.task.findMany({
        where: {
          workspaceId,
          deletedAt: null,
          ...(input.projectId ? { projectId: input.projectId } : {}),
        },
        include: {
          blockedBy: { include: { blocker: { select: { status: true } } } },
        },
      });

      const completedRecently = tasks.filter(
        (t) => t.status === "Done" && t.updatedAt >= since
      );
      const risk = evaluateProjectRisk({
        tasks: tasks.map((t) => ({
          id: t.id,
          title: t.title,
          status: t.status,
          priority: t.priority,
          assigneeId: t.assigneeId,
          dueDate: t.dueDate,
          isBlocked: t.blockedBy.some((b) => b.blocker.status !== "Done"),
        })),
        milestones: [],
      });

      let narrative = `Completed ${completedRecently.length} task(s) in the last ${input.daysLookback} days. Current delivery status: ${risk.riskLevel} (score ${risk.score}/100).`;

      if (isGeminiConfigured) {
        try {
          const aiRes = await generateGeminiContent({
            systemInstruction:
              "Write a concise 3-4 sentence executive weekly status summary strictly grounded in the provided metrics. Do not invent facts.",
            prompt: JSON.stringify({
              lookbackDays: input.daysLookback,
              completedRecentlyCount: completedRecently.length,
              completedTitles: completedRecently.slice(0, 10).map((t) => t.title),
              risk,
            }),
          });
          if (aiRes.text) narrative = aiRes.text;
          await prisma.aIUsage.create({
            data: {
              workspaceId,
              userId: req.user!.id,
              feature: "weekly_report",
              inputTokens: aiRes.inputTokens,
              outputTokens: aiRes.outputTokens,
            },
          });
        } catch {
          // Gracefully retain deterministic summary if Gemini is unreachable
        }
      }

      const markdown = [
        `# Flowboard Weekly Executive Report`,
        `Generated: ${new Date().toISOString().slice(0, 10)} (Last ${input.daysLookback} days)`,
        ``,
        `## Executive Summary`,
        narrative,
        ``,
        `## Verified Metrics`,
        `- Total Tasks: ${risk.metrics.totalTasks}`,
        `- Completed (All-Time): ${risk.metrics.completedTasks} (${risk.metrics.completionRate}%)`,
        `- Completed (Last ${input.daysLookback}d): ${completedRecently.length}`,
        `- Overdue Active Tasks: ${risk.metrics.overdueTasks}`,
        `- Blocked Tasks: ${risk.metrics.blockedTasks}`,
        `- Risk Level: **${risk.riskLevel}** (${risk.score}/100)`,
        ``,
        `## Risk Signals`,
        ...risk.reasons.map((r) => `- [${r.severity.toUpperCase()}] ${r.message}`),
      ].join("\n");

      res.json({
        generatedAt: new Date().toISOString(),
        risk,
        completedRecentlyCount: completedRecently.length,
        narrative,
        markdown,
      });
    } catch (err) {
      next(err);
    }
  }
);
