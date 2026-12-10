import { createContext, useContext, type ReactNode } from "react";
import type { Tables } from "@/integrations/supabase/types";
import { permissionsFor, type ProjectPermissions, type ProjectRole } from "@/lib/project-roles";

export type ProjectRow = Tables<"projects">;

const ProjectContext = createContext<ProjectRow | null>(null);
const RoleContext = createContext<ProjectRole | null>(null);

export function ProjectProvider({
  project,
  role = "owner",
  children,
}: {
  project: ProjectRow;
  role?: ProjectRole | null;
  children: ReactNode;
}) {
  return (
    <ProjectContext.Provider value={project}>
      <RoleContext.Provider value={role}>{children}</RoleContext.Provider>
    </ProjectContext.Provider>
  );
}

/** The project resolved by the `/projects/$projectSlug` layout. */
export function useProject(): ProjectRow {
  const project = useContext(ProjectContext);
  if (!project) throw new Error("useProject must be used inside a project route.");
  return project;
}

export function useProjectId(): string {
  return useProject().id;
}

export function useProjectRole(): ProjectRole | null {
  return useContext(RoleContext);
}

export function useProjectPermissions(): ProjectPermissions {
  return permissionsFor(useContext(RoleContext));
}
