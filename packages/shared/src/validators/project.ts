import { z } from "zod";

export const projectVisibilitySchema = z.enum(["WORKSPACE", "PRIVATE"]);
export const projectStatusSchema = z.enum([
  "PLANNING",
  "ACTIVE",
  "ON_HOLD",
  "COMPLETED",
  "ARCHIVED",
]);
export const taskPrioritySchema = z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]);
export const milestoneStatusSchema = z.enum(["OPEN", "COMPLETED", "DELAYED"]);

export const createProjectSchema = z.object({
  name: z.string().trim().min(2, "Project name is required").max(80),
  description: z.string().trim().max(2000).optional().default(""),
  category: z.string().trim().max(50).optional(),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a 6-digit hex code")
    .default("#244B3B"),
  visibility: projectVisibilitySchema.default("WORKSPACE"),
  status: projectStatusSchema.default("ACTIVE"),
  priority: taskPrioritySchema.default("MEDIUM"),
  deadline: z.string().datetime().nullable().optional(),
  customStatuses: z
    .array(z.string().trim().min(1).max(32))
    .min(2)
    .max(10)
    .optional(),
});

export const updateProjectSchema = createProjectSchema.partial();

export const createMilestoneSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).optional().default(""),
  dueDate: z.string().datetime().nullable().optional(),
  status: milestoneStatusSchema.default("OPEN"),
});

export const updateMilestoneSchema = createMilestoneSchema.partial();

export const createTaskSchema = z.object({
  projectId: z.string().min(1),
  milestoneId: z.string().min(1).nullable().optional(),
  title: z.string().trim().min(1, "Task title is required").max(180),
  description: z.string().trim().max(10000).optional().default(""),
  status: z.string().trim().min(1).max(40).default("Backlog"),
  priority: taskPrioritySchema.default("MEDIUM"),
  assigneeId: z.string().min(1).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(30)).max(12).optional().default([]),
  labelIds: z.array(z.string().min(1)).max(10).optional().default([]),
  startDate: z.string().datetime().nullable().optional(),
  dueDate: z.string().datetime().nullable().optional(),
  estimatedMinutes: z.number().int().min(0).max(100000).nullable().optional(),
});

export const updateTaskSchema = z.object({
  expectedVersion: z.number().int().min(1),
  title: z.string().trim().min(1).max(180).optional(),
  description: z.string().trim().max(10000).optional(),
  status: z.string().trim().min(1).max(40).optional(),
  priority: taskPrioritySchema.optional(),
  milestoneId: z.string().min(1).nullable().optional(),
  assigneeId: z.string().min(1).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(30)).max(12).optional(),
  startDate: z.string().datetime().nullable().optional(),
  dueDate: z.string().datetime().nullable().optional(),
  estimatedMinutes: z.number().int().min(0).max(100000).nullable().optional(),
});

export const reorderTaskSchema = z.object({
  expectedVersion: z.number().int().min(1),
  status: z.string().trim().min(1).max(40),
  position: z.number().finite(),
});

export const createSubtaskSchema = z.object({
  title: z.string().trim().min(1).max(180),
});

export const updateSubtaskSchema = z.object({
  title: z.string().trim().min(1).max(180).optional(),
  completed: z.boolean().optional(),
  position: z.number().int().min(0).optional(),
});

export const createDependencySchema = z.object({
  blockerId: z.string().min(1),
});

export const createLabelSchema = z.object({
  name: z.string().trim().min(1).max(36),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .default("#628F85"),
});

export const createTimeEntrySchema = z.object({
  minutes: z.number().int().min(1).max(1440),
  note: z.string().trim().max(300).optional().default(""),
  loggedAt: z.string().datetime().optional(),
});
