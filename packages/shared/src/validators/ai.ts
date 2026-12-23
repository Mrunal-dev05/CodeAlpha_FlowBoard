import { z } from "zod";
import { taskPrioritySchema } from "./project";

export const aiChatSchema = z.object({
  conversationId: z.string().min(1).optional(),
  projectId: z.string().min(1).optional(),
  message: z.string().trim().min(1, "Message is required").max(4000),
});

export const taskBreakdownRequestSchema = z.object({
  projectId: z.string().min(1),
  goal: z.string().trim().min(5, "Describe the goal or feature to break down").max(3000),
  maxTasks: z.number().int().min(2).max(15).default(6),
});

export const meetingNotesRequestSchema = z.object({
  projectId: z.string().min(1),
  notes: z.string().trim().min(10, "Paste meeting notes to extract tasks").max(15000),
});

export const proposedTaskSchema = z.object({
  title: z.string().trim().min(2).max(180),
  description: z.string().trim().max(2000).default(""),
  priority: taskPrioritySchema.default("MEDIUM"),
  estimatedMinutes: z.number().int().min(15).max(10000).nullable().optional(),
  suggestedSubtasks: z.array(z.string().trim().min(1).max(180)).max(8).default([]),
});

export const approveProposedTasksSchema = z.object({
  projectId: z.string().min(1),
  status: z.string().trim().min(1).max(40).default("Backlog"),
  tasks: z.array(proposedTaskSchema).min(1).max(20),
});

export const weeklyReportRequestSchema = z.object({
  projectId: z.string().min(1).optional(),
  daysLookback: z.number().int().min(1).max(30).default(7),
});

export type ProposedTask = z.infer<typeof proposedTaskSchema>;
