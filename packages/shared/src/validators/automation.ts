import { z } from "zod";

export const automationTriggerSchema = z.enum([
  "TASK_OVERDUE",
  "TASK_COMPLETED",
  "USER_MENTIONED",
  "DEADLINE_APPROACHING",
  "MILESTONE_TASKS_COMPLETED",
  "HIGH_PRIORITY_CREATED",
]);

export const automationActionSchema = z.enum([
  "NOTIFY_ASSIGNEE",
  "NOTIFY_PROJECT_MANAGER",
  "UPDATE_PROJECT_PROGRESS",
  "CREATE_REMINDER",
  "UPDATE_MILESTONE_STATUS",
  "SEND_NOTIFICATION",
]);

export const automationConditionsSchema = z
  .object({
    priorityIn: z.array(z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"])).optional(),
    statusEquals: z.string().trim().min(1).max(40).optional(),
    onlyUnassigned: z.boolean().optional(),
  })
  .default({});

export const createAutomationSchema = z.object({
  projectId: z.string().min(1).nullable().optional(),
  name: z.string().trim().min(2, "Rule name is required").max(100),
  enabled: z.boolean().default(true),
  trigger: automationTriggerSchema,
  conditions: automationConditionsSchema,
  action: automationActionSchema,
  actionConfig: z
    .object({
      messageTemplate: z.string().trim().max(400).optional(),
      targetMilestoneStatus: z.enum(["OPEN", "COMPLETED", "DELAYED"]).optional(),
    })
    .default({}),
});

export const updateAutomationSchema = createAutomationSchema.partial();

export const dispatchAutomationEventSchema = z.object({
  trigger: automationTriggerSchema,
  projectId: z.string().min(1).optional(),
  resourceId: z.string().min(1),
  payload: z.record(z.string(), z.unknown()).default({}),
});
