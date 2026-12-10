export type ProjectRole = "owner" | "admin" | "editor" | "moderator" | "viewer";

/** Mirrors public.project_role_rank in the database. */
export const ROLE_RANK: Record<ProjectRole, number> = {
  owner: 5,
  admin: 4,
  editor: 3,
  moderator: 2,
  viewer: 1,
};

export const ROLE_LABELS: Record<ProjectRole, string> = {
  owner: "Owner",
  admin: "Admin",
  editor: "Editor",
  moderator: "Moderator",
  viewer: "Viewer",
};

export const ROLE_DESCRIPTIONS: Record<Exclude<ProjectRole, "owner">, string> = {
  admin: "Edit, publish, change settings and manage collaborators",
  editor: "Edit layers, styles, labels, popups and views; manage comments",
  moderator: "Approve, hide, edit and reply to comments",
  viewer: "Open the map in the editor without making changes",
};

export function rankToRole(rank: number): ProjectRole | null {
  return (Object.keys(ROLE_RANK) as ProjectRole[]).find((r) => ROLE_RANK[r] === rank) ?? null;
}

export function permissionsFor(role: ProjectRole | null) {
  const rank = role ? ROLE_RANK[role] : 0;
  return {
    canView: rank >= 1,
    canModerate: rank >= 2,
    canEdit: rank >= 3,
    canPublish: rank >= 4,
    canManageMembers: rank >= 4,
    canAssignAdmin: rank >= 5,
    canDelete: rank >= 5,
  };
}

/** Roles the current user may hand out to others. */
export function assignableRoles(role: ProjectRole | null): Exclude<ProjectRole, "owner">[] {
  const p = permissionsFor(role);
  if (!p.canManageMembers) return [];
  return p.canAssignAdmin
    ? ["admin", "editor", "moderator", "viewer"]
    : ["editor", "moderator", "viewer"];
}

export type ProjectPermissions = ReturnType<typeof permissionsFor>;
