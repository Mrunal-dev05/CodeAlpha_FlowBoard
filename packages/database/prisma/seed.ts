import crypto from "node:crypto";
import { prisma } from "../src";

async function hashDemoPassword(plain: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(plain, salt, 64, { N: 16384, r: 8, p: 1 }, (err, key) =>
      err ? reject(err) : resolve(key)
    );
  });
  return `scrypt$16384$${salt}$${derived.toString("hex")}`;
}

async function main() {
  const email = "demo@flowboard.app";
  const passwordHash = await hashDemoPassword("Flowboard2026!");

  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      name: "Demo Workspace Owner",
      passwordHash,
      emailVerifiedAt: new Date(),
    },
  });

  const workspace = await prisma.workspace.upsert({
    where: { slug: "nordik-studio" },
    update: {},
    create: {
      name: "Nordik Product Studio",
      slug: "nordik-studio",
      teamSize: "2_TO_10",
      purpose: "PRODUCT_ENGINEERING",
      members: {
        create: { userId: user.id, role: "OWNER" },
      },
    },
  });

  const existingProject = await prisma.project.findFirst({
    where: { workspaceId: workspace.id, name: "Flowboard Core Launch" },
  });

  if (!existingProject) {
    const project = await prisma.project.create({
      data: {
        workspaceId: workspace.id,
        name: "Flowboard Core Launch",
        description: "Initial release milestones, synchronized views, and real-time rollout.",
        color: "#244B3B",
        visibility: "WORKSPACE",
        managerId: user.id,
        members: { create: { userId: user.id, role: "PROJECT_MANAGER" } },
      },
    });

    const milestone = await prisma.milestone.create({
      data: {
        projectId: project.id,
        title: "Public Beta Release",
        dueDate: new Date(Date.now() + 14 * 86400000),
      },
    });

    await prisma.task.createMany({
      data: [
        {
          workspaceId: workspace.id,
          projectId: project.id,
          milestoneId: milestone.id,
          title: "Verify multi-tenant RBAC guards",
          status: "Done",
          priority: "HIGH",
          position: 1000,
          assigneeId: user.id,
          creatorId: user.id,
        },
        {
          workspaceId: workspace.id,
          projectId: project.id,
          milestoneId: milestone.id,
          title: "Configure Redis + BullMQ automation queue",
          status: "In Progress",
          priority: "URGENT",
          position: 1000,
          assigneeId: user.id,
          creatorId: user.id,
          dueDate: new Date(Date.now() + 5 * 86400000),
        },
        {
          workspaceId: workspace.id,
          projectId: project.id,
          milestoneId: milestone.id,
          title: "Polish dark-mode contrast on Timeline view",
          status: "Backlog",
          priority: "MEDIUM",
          position: 1000,
          creatorId: user.id,
          dueDate: new Date(Date.now() + 10 * 86400000),
        },
      ],
    });
  }

  console.info("Seed completed: demo@flowboard.app / Flowboard2026! (workspace: nordik-studio)");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
