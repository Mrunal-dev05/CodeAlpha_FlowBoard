import { Router, type Request, type Response } from "express";
import { prisma } from "@flowboard/database";
import {
  acceptInvitationSchema,
  canManageRole,
  createWorkspaceSchema,
  inviteMemberSchema,
  onboardingProjectSchema,
  slugifyWorkspaceName,
  updateMemberRoleSchema,
  updateWorkspaceSchema,
  violatesLastOwnerGuard,
  type WorkspaceRole,
} from "@flowboard/shared";
import { generateOpaqueToken, hashToken } from "../lib/crypto";
import { sendWorkspaceInvitationEmail } from "../lib/mailer";
import { requireAuth, requireWorkspacePermission } from "../middleware/auth";

export const workspacesRouter = Router();

workspacesRouter.use(requireAuth);

async function ensureUniqueSlug(requested: string): Promise<string> {
  const base = slugifyWorkspaceName(requested);
  const existing = await prisma.workspace.findUnique({
    where: { slug: base },
    select: { id: true },
  });
  if (!existing) return base;

  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base}-${suffix}`;
}

workspacesRouter.get("/", async (req: Request, res: Response, next) => {
  try {
    const memberships = await prisma.workspaceMember.findMany({
      where: {
        userId: req.user!.id,
        workspace: { deletedAt: null },
      },
      include: {
        workspace: {
          include: {
            _count: { select: { members: true, projects: true } },
          },
        },
      },
      orderBy: { joinedAt: "asc" },
    });

    res.json({
      workspaces: memberships.map((m) => ({
        id: m.workspace.id,
        name: m.workspace.name,
        slug: m.workspace.slug,
        teamSize: m.workspace.teamSize,
        purpose: m.workspace.purpose,
        plan: m.workspace.plan,
        role: m.role,
        memberCount: m.workspace._count.members,
        projectCount: m.workspace._count.projects,
      })),
    });
  } catch (err) {
    next(err);
  }
});

workspacesRouter.post("/", async (req: Request, res: Response, next) => {
  try {
    const input = createWorkspaceSchema.parse(req.body);
    const slug = await ensureUniqueSlug(input.slug ?? input.name);

    const workspace = await prisma.$transaction(async (tx) => {
      const created = await tx.workspace.create({
        data: {
          name: input.name,
          slug,
          teamSize: input.teamSize,
          purpose: input.purpose,
          members: {
            create: {
              userId: req.user!.id,
              role: "OWNER",
            },
          },
        },
      });

      await tx.activityLog.create({
        data: {
          workspaceId: created.id,
          actorId: req.user!.id,
          resourceType: "WORKSPACE",
          resourceId: created.id,
          action: "WORKSPACE_CREATED",
          metadata: { name: created.name, slug: created.slug },
        },
      });

      return created;
    });

    res.status(201).json({
      workspace: {
        id: workspace.id,
        name: workspace.name,
        slug: workspace.slug,
        teamSize: workspace.teamSize,
        purpose: workspace.purpose,
        role: "OWNER",
      },
    });
  } catch (err) {
    next(err);
  }
});

workspacesRouter.get(
  "/:workspaceId",
  requireWorkspacePermission("workspace:read"),
  async (req: Request, res: Response, next) => {
    try {
      const { workspaceId, role } = req.workspaceContext!;
      const canSeeInvites = role === "OWNER" || role === "ADMIN";

      const workspace = await prisma.workspace.findFirst({
        where: { id: workspaceId, deletedAt: null },
        include: {
          members: {
            include: {
              user: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  avatarUrl: true,
                },
              },
            },
            orderBy: { joinedAt: "asc" },
          },
          invitations: canSeeInvites
            ? {
                where: { status: "PENDING" },
                select: {
                  id: true,
                  email: true,
                  role: true,
                  status: true,
                  expiresAt: true,
                  createdAt: true,
                },
                orderBy: { createdAt: "desc" },
              }
            : false,
          projects: {
            where: { deletedAt: null },
            select: {
              id: true,
              name: true,
              color: true,
              status: true,
              visibility: true,
            },
            orderBy: { createdAt: "desc" },
          },
        },
      });

      if (!workspace) {
        res.status(404).json({ error: "Workspace not found" });
        return;
      }

      res.json({ workspace, currentUserRole: role });
    } catch (err) {
      next(err);
    }
  }
);

workspacesRouter.patch(
  "/:workspaceId",
  requireWorkspacePermission("workspace:update"),
  async (req: Request, res: Response, next) => {
    try {
      const input = updateWorkspaceSchema.parse(req.body);
      const updated = await prisma.workspace.update({
        where: { id: req.workspaceContext!.workspaceId },
        data: input,
        select: {
          id: true,
          name: true,
          slug: true,
          teamSize: true,
          purpose: true,
        },
      });
      res.json({ workspace: updated });
    } catch (err) {
      next(err);
    }
  }
);

workspacesRouter.delete(
  "/:workspaceId",
  requireWorkspacePermission("workspace:delete"),
  async (req: Request, res: Response, next) => {
    try {
      await prisma.workspace.update({
        where: { id: req.workspaceContext!.workspaceId },
        data: { deletedAt: new Date() },
      });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

workspacesRouter.post(
  "/:workspaceId/invitations",
  requireWorkspacePermission("member:invite"),
  async (req: Request, res: Response, next) => {
    try {
      const input = inviteMemberSchema.parse(req.body);
      const { workspaceId, role: actorRole } = req.workspaceContext!;

      if (!canManageRole(actorRole, "VIEWER", input.role as WorkspaceRole)) {
        res.status(403).json({
          error: "You cannot invite a member with a role equal to or higher than your own",
        });
        return;
      }

      const workspace = await prisma.workspace.findUnique({
        where: { id: workspaceId },
        select: { id: true, name: true },
      });
      if (!workspace) {
        res.status(404).json({ error: "Workspace not found" });
        return;
      }

      const existingMember = await prisma.workspaceMember.findFirst({
        where: { workspaceId, user: { email: input.email } },
        select: { id: true },
      });
      if (existingMember) {
        res.status(409).json({ error: "User is already a member of this workspace" });
        return;
      }

      const rawToken = generateOpaqueToken(32);
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

      const invitation = await prisma.invitation.create({
        data: {
          workspaceId,
          email: input.email,
          role: input.role,
          tokenHash: hashToken(rawToken),
          invitedById: req.user!.id,
          expiresAt,
        },
        select: {
          id: true,
          email: true,
          role: true,
          status: true,
          expiresAt: true,
        },
      });

      await sendWorkspaceInvitationEmail({
        email: input.email,
        workspaceName: workspace.name,
        inviterName: req.user!.name,
        role: input.role,
        rawToken,
      });

      await prisma.activityLog.create({
        data: {
          workspaceId,
          actorId: req.user!.id,
          resourceType: "INVITATION",
          resourceId: invitation.id,
          action: "MEMBER_INVITED",
          metadata: { email: input.email, role: input.role },
        },
      });

      res.status(201).json({ invitation });
    } catch (err) {
      next(err);
    }
  }
);

workspacesRouter.post(
  "/invitations/accept",
  async (req: Request, res: Response, next) => {
    try {
      const { token } = acceptInvitationSchema.parse(req.body);
      const tokenHash = hashToken(token);

      const invitation = await prisma.invitation.findFirst({
        where: {
          tokenHash,
          status: "PENDING",
          expiresAt: { gt: new Date() },
        },
        include: {
          workspace: { select: { id: true, name: true, slug: true, deletedAt: true } },
        },
      });

      if (!invitation || invitation.workspace.deletedAt) {
        res.status(400).json({ error: "Invitation is invalid or has expired" });
        return;
      }

      if (invitation.email.toLowerCase() !== req.user!.email.toLowerCase()) {
        res.status(403).json({
          error: "This invitation was issued for a different email address",
        });
        return;
      }

      await prisma.$transaction(async (tx) => {
        await tx.workspaceMember.upsert({
          where: {
            workspaceId_userId: {
              workspaceId: invitation.workspaceId,
              userId: req.user!.id,
            },
          },
          update: { role: invitation.role },
          create: {
            workspaceId: invitation.workspaceId,
            userId: req.user!.id,
            role: invitation.role,
          },
        });

        await tx.invitation.update({
          where: { id: invitation.id },
          data: { status: "ACCEPTED" },
        });

        await tx.activityLog.create({
          data: {
            workspaceId: invitation.workspaceId,
            actorId: req.user!.id,
            resourceType: "WORKSPACE_MEMBER",
            resourceId: req.user!.id,
            action: "INVITATION_ACCEPTED",
            metadata: { role: invitation.role },
          },
        });
      });

      res.json({
        ok: true,
        workspace: {
          id: invitation.workspace.id,
          name: invitation.workspace.name,
          slug: invitation.workspace.slug,
          role: invitation.role,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

workspacesRouter.patch(
  "/:workspaceId/members/:memberId",
  requireWorkspacePermission("member:update_role"),
  async (req: Request, res: Response, next) => {
    try {
      const { role: nextRole } = updateMemberRoleSchema.parse(req.body);
      const { workspaceId, role: actorRole } = req.workspaceContext!;
      const memberId = String(req.params.memberId);

      const target = await prisma.workspaceMember.findFirst({
        where: { id: memberId, workspaceId },
      });
      if (!target) {
        res.status(404).json({ error: "Workspace member not found" });
        return;
      }

      if (
        !canManageRole(
          actorRole,
          target.role as WorkspaceRole,
          nextRole as WorkspaceRole
        )
      ) {
        res.status(403).json({ error: "Cannot assign or modify this role" });
        return;
      }

      const ownerCount = await prisma.workspaceMember.count({
        where: { workspaceId, role: "OWNER" },
      });

      if (
        violatesLastOwnerGuard(
          target.role as WorkspaceRole,
          nextRole as WorkspaceRole,
          ownerCount
        )
      ) {
        res.status(400).json({
          error: "Workspace must retain at least one OWNER",
        });
        return;
      }

      const updated = await prisma.workspaceMember.update({
        where: { id: target.id },
        data: { role: nextRole },
        select: { id: true, userId: true, role: true },
      });

      res.json({ member: updated });
    } catch (err) {
      next(err);
    }
  }
);

workspacesRouter.delete(
  "/:workspaceId/members/:memberId",
  requireWorkspacePermission("member:remove"),
  async (req: Request, res: Response, next) => {
    try {
      const { workspaceId, role: actorRole } = req.workspaceContext!;
      const memberId = String(req.params.memberId);

      const target = await prisma.workspaceMember.findFirst({
        where: { id: memberId, workspaceId },
      });
      if (!target) {
        res.status(404).json({ error: "Workspace member not found" });
        return;
      }

      if (!canManageRole(actorRole, target.role as WorkspaceRole)) {
        res.status(403).json({ error: "Cannot remove a member with equal or higher role" });
        return;
      }

      const ownerCount = await prisma.workspaceMember.count({
        where: { workspaceId, role: "OWNER" },
      });
      if (violatesLastOwnerGuard(target.role as WorkspaceRole, null, ownerCount)) {
        res.status(400).json({ error: "Cannot remove the sole workspace OWNER" });
        return;
      }

      await prisma.workspaceMember.delete({ where: { id: target.id } });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

workspacesRouter.post(
  "/:workspaceId/onboarding/first-project",
  requireWorkspacePermission("project:create"),
  async (req: Request, res: Response, next) => {
    try {
      const input = onboardingProjectSchema.parse(req.body);
      const { workspaceId } = req.workspaceContext!;

      const project = await prisma.$transaction(async (tx) => {
        const created = await tx.project.create({
          data: {
            workspaceId,
            name: input.name,
            description: input.description,
            color: input.color,
            visibility: input.visibility,
            managerId: req.user!.id,
            members: {
              create: { userId: req.user!.id, role: "PROJECT_MANAGER" },
            },
          },
          select: {
            id: true,
            name: true,
            color: true,
            visibility: true,
            status: true,
          },
        });

        await tx.activityLog.create({
          data: {
            workspaceId,
            actorId: req.user!.id,
            resourceType: "PROJECT",
            resourceId: created.id,
            action: "PROJECT_CREATED",
            metadata: { name: created.name, via: "onboarding" },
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
