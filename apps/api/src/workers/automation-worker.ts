import { Queue, Worker, type Job } from "bullmq";
import IORedis from "ioredis";
import { prisma } from "@flowboard/database";
import {
  buildAutomationIdempotencyKey,
  matchesAutomationConditions,
  type AutomationConditions,
  type AutomationEventPayload,
} from "@flowboard/shared";
import { emitUserNotification } from "../realtime/socket";

export interface AutomationJobData {
  workspaceId: string;
  projectId?: string;
  trigger:
    | "TASK_OVERDUE"
    | "TASK_COMPLETED"
    | "USER_MENTIONED"
    | "DEADLINE_APPROACHING"
    | "MILESTONE_TASKS_COMPLETED"
    | "HIGH_PRIORITY_CREATED";
  resourceId: string;
  eventBucket: string;
  payload: AutomationEventPayload;
}

const QUEUE_NAME = "flowboard-automations";
let queueInstance: Queue<AutomationJobData> | null = null;
let workerInstance: Worker<AutomationJobData> | null = null;

function createRedisConnection() {
  const url = process.env.REDIS_URL;
  if (!url) return null;
  return new IORedis(url, { maxRetriesPerRequest: null });
}

export async function processAutomationJob(data: AutomationJobData): Promise<{
  evaluated: number;
  executed: number;
  skipped: number;
}> {
  const rules = await prisma.automation.findMany({
    where: {
      workspaceId: data.workspaceId,
      enabled: true,
      trigger: data.trigger,
      ...(data.projectId
        ? { OR: [{ projectId: null }, { projectId: data.projectId }] }
        : { projectId: null }),
    },
  });

  let executed = 0;
  let skipped = 0;

  for (const rule of rules) {
    const idempotencyKey = buildAutomationIdempotencyKey(
      rule.id,
      data.resourceId,
      data.eventBucket
    );

    // Idempotency guard: never re-run already processed rule+resource+bucket
    const existing = await prisma.automationExecution.findUnique({
      where: { idempotencyKey },
      select: { id: true },
    });
    if (existing) {
      skipped += 1;
      continue;
    }

    const conditions = rule.conditions as AutomationConditions;
    if (!matchesAutomationConditions(conditions, data.payload)) {
      await prisma.automationExecution.create({
        data: {
          automationId: rule.id,
          idempotencyKey,
          status: "SKIPPED",
          payload: data.payload as never,
        },
      });
      skipped += 1;
      continue;
    }

    try {
      const config = (rule.actionConfig || {}) as {
        messageTemplate?: string;
        targetMilestoneStatus?: "OPEN" | "COMPLETED" | "DELAYED";
      };

      const targetUserId =
        typeof data.payload.assigneeId === "string"
          ? data.payload.assigneeId
          : typeof data.payload.managerId === "string"
            ? data.payload.managerId
            : null;

      if (
        (rule.action === "NOTIFY_ASSIGNEE" ||
          rule.action === "NOTIFY_PROJECT_MANAGER" ||
          rule.action === "SEND_NOTIFICATION" ||
          rule.action === "CREATE_REMINDER") &&
        targetUserId
      ) {
        const notif = await prisma.notification.create({
          data: {
            workspaceId: data.workspaceId,
            userId: targetUserId,
            type: `AUTOMATION_${rule.trigger}`,
            title: `Automation: ${rule.name}`,
            body:
              config.messageTemplate ||
              `Rule "${rule.name}" triggered for resource ${data.resourceId}.`,
          },
        });
        emitUserNotification(targetUserId, notif);
      } else if (
        rule.action === "UPDATE_MILESTONE_STATUS" &&
        typeof data.payload.milestoneId === "string"
      ) {
        await prisma.milestone.update({
          where: { id: data.payload.milestoneId },
          data: { status: config.targetMilestoneStatus || "COMPLETED" },
        });
      }

      await prisma.automationExecution.create({
        data: {
          automationId: rule.id,
          idempotencyKey,
          status: "SUCCESS",
          payload: data.payload as never,
        },
      });
      executed += 1;
    } catch (err) {
      await prisma.automationExecution.create({
        data: {
          automationId: rule.id,
          idempotencyKey,
          status: "FAILED",
          errorMessage: err instanceof Error ? err.message : "Execution error",
          payload: data.payload as never,
        },
      });
      throw err;
    }
  }

  return { evaluated: rules.length, executed, skipped };
}

export function initAutomationWorker() {
  const connection = createRedisConnection();
  if (!connection) {
    console.info(
      "[flowboard:automation] REDIS_URL not set; automations will execute inline without a durable background queue."
    );
    return;
  }

  queueInstance = new Queue<AutomationJobData>(QUEUE_NAME, {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: "exponential", delay: 2000 },
      removeOnComplete: 500,
      removeOnFail: 1000,
    },
  });

  workerInstance = new Worker<AutomationJobData>(
    QUEUE_NAME,
    async (job: Job<AutomationJobData>) => processAutomationJob(job.data),
    { connection: createRedisConnection()!, concurrency: 5 }
  );

  workerInstance.on("failed", (job, err) => {
    console.error(`[flowboard:automation:failed] job=${job?.id}`, err.message);
  });
}

export async function enqueueAutomationEvent(data: AutomationJobData) {
  if (queueInstance) {
    await queueInstance.add(data.trigger, data);
    return { mode: "queued" as const };
  }
  const result = await processAutomationJob(data);
  return { mode: "inline" as const, result };
}
