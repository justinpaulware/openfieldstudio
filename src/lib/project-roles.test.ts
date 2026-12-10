import { describe, expect, it } from "vitest";
import { assignableRoles, permissionsFor, rankToRole } from "./project-roles";

describe("project roles", () => {
  it("viewers can only view", () => {
    expect(permissionsFor("viewer")).toMatchObject({ canView: true, canModerate: false, canEdit: false });
  });
  it("moderators manage comments but cannot edit layers", () => {
    expect(permissionsFor("moderator")).toMatchObject({ canModerate: true, canEdit: false });
  });
  it("editors edit but cannot publish or share", () => {
    expect(permissionsFor("editor")).toMatchObject({ canEdit: true, canPublish: false, canManageMembers: false });
  });
  it("admins publish and share but cannot delete the map", () => {
    expect(permissionsFor("admin")).toMatchObject({ canPublish: true, canManageMembers: true, canDelete: false });
  });
  it("only owners can add admins", () => {
    expect(assignableRoles("owner")).toContain("admin");
    expect(assignableRoles("admin")).not.toContain("admin");
    expect(assignableRoles("editor")).toEqual([]);
  });
  it("maps database rank to role", () => {
    expect(rankToRole(5)).toBe("owner");
    expect(rankToRole(0)).toBeNull();
  });
});
