import { z } from "zod";

export const workspaceRoleSchema = z.enum([
  "OWNER",
  "ADMIN",
  "PROJECT_MANAGER",
  "MEMBER",
  "VIEWER",
]);

export const teamSizeSchema = z.enum([
  "JUST_ME",
  "2_TO_10",
  "11_TO_50",
  "51_TO_200",
  "200_PLUS",
]);

export const workspacePurposeSchema = z.enum([
  "PRODUCT_ENGINEERING",
  "DESIGN_CREATIVE",
  "OPERATIONS",
  "MARKETING",
  "CLIENT_SERVICES",
  "PERSONAL_PROJECTS",
]);

export const createWorkspaceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Workspace name must be at least 2 characters")
    .max(60, "Workspace name cannot exceed 60 characters"),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/, "Slug may only contain lowercase letters, numbers, and hyphens")
    .min(2)
    .max(48)
    .optional(),
  teamSize: teamSizeSchema.optional(),
  purpose: workspacePurposeSchema.optional(),
});

export const updateWorkspaceSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  teamSize: teamSizeSchema.optional(),
  purpose: workspacePurposeSchema.optional(),
});

export const inviteMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  role: workspaceRoleSchema.exclude(["OWNER"]).default("MEMBER"),
});

export const acceptInvitationSchema = z.object({
  token: z.string().trim().min(16, "Invalid invitation token"),
});

export const updateMemberRoleSchema = z.object({
  role: workspaceRoleSchema,
});

export const onboardingProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Project name must be at least 2 characters")
    .max(80),
  description: z.string().trim().max(500).optional().default(""),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a 6-digit hex code")
    .default("#244B3B"),
  visibility: z.enum(["WORKSPACE", "PRIVATE"]).default("WORKSPACE"),
});

export function slugifyWorkspaceName(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 36);
  return base || "workspace";
}
