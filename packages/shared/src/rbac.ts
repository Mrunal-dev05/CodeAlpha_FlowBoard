export type WorkspaceRole =
  | "OWNER"
  | "ADMIN"
  | "PROJECT_MANAGER"
  | "MEMBER"
  | "VIEWER";

export type Permission =
  | "workspace:read"
  | "workspace:update"
  | "workspace:delete"
  | "member:read"
  | "member:invite"
  | "member:update_role"
  | "member:remove"
  | "project:create"
  | "project:update"
  | "project:delete"
  | "task:read"
  | "task:write"
  | "task:delete"
  | "comment:write"
  | "automation:manage"
  | "ai:use";

export const ROLE_RANK: Record<WorkspaceRole, number> = {
  VIEWER: 1,
  MEMBER: 2,
  PROJECT_MANAGER: 3,
  ADMIN: 4,
  OWNER: 5,
};

const ROLE_PERMISSIONS: Record<WorkspaceRole, ReadonlySet<Permission>> = {
  VIEWER: new Set<Permission>([
    "workspace:read",
    "member:read",
    "task:read",
  ]),
  MEMBER: new Set<Permission>([
    "workspace:read",
    "member:read",
    "task:read",
    "task:write",
    "comment:write",
    "ai:use",
  ]),
  PROJECT_MANAGER: new Set<Permission>([
    "workspace:read",
    "member:read",
    "project:create",
    "project:update",
    "project:delete",
    "task:read",
    "task:write",
    "task:delete",
    "comment:write",
    "automation:manage",
    "ai:use",
  ]),
  ADMIN: new Set<Permission>([
    "workspace:read",
    "workspace:update",
    "member:read",
    "member:invite",
    "member:update_role",
    "member:remove",
    "project:create",
    "project:update",
    "project:delete",
    "task:read",
    "task:write",
    "task:delete",
    "comment:write",
    "automation:manage",
    "ai:use",
  ]),
  OWNER: new Set<Permission>([
    "workspace:read",
    "workspace:update",
    "workspace:delete",
    "member:read",
    "member:invite",
    "member:update_role",
    "member:remove",
    "project:create",
    "project:update",
    "project:delete",
    "task:read",
    "task:write",
    "task:delete",
    "comment:write",
    "automation:manage",
    "ai:use",
  ]),
};

export function hasPermission(role: WorkspaceRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}

export function hasMinimumRole(role: WorkspaceRole, minimum: WorkspaceRole): boolean {
  return (ROLE_RANK[role] ?? 0) >= (ROLE_RANK[minimum] ?? 99);
}

/**
 * Prevents privilege escalation: an actor can only assign or modify roles
 * strictly below their own rank (except OWNER who may promote/manage ADMINs
 * and transfer ownership explicitly).
 */
export function canManageRole(
  actorRole: WorkspaceRole,
  targetCurrentRole: WorkspaceRole,
  targetNextRole?: WorkspaceRole
): boolean {
  if (!hasPermission(actorRole, "member:update_role")) {
    return false;
  }
  const actorRank = ROLE_RANK[actorRole];
  if (actorRole !== "OWNER" && ROLE_RANK[targetCurrentRole] >= actorRank) {
    return false;
  }
  if (targetNextRole && actorRole !== "OWNER" && ROLE_RANK[targetNextRole] >= actorRank) {
    return false;
  }
  return true;
}

/**
 * Ensures a workspace is never left orphaned without at least one OWNER.
 */
export function violatesLastOwnerGuard(
  targetCurrentRole: WorkspaceRole,
  targetNextRole: WorkspaceRole | null,
  ownerCount: number
): boolean {
  const removingOwnership =
    targetCurrentRole === "OWNER" && targetNextRole !== "OWNER";
  return removingOwnership && ownerCount <= 1;
}
