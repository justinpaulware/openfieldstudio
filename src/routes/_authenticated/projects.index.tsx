import { useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

import { ProjectGallery } from "@/components/projects/project-gallery";
import { SharedProjects } from "@/components/projects/shared-projects";

export type LibrarySort = "name" | "updated" | "created" | "status" | "custom";

export type LibrarySearch = {
  folder?: string;
  sort?: LibrarySort;
  dir?: "asc" | "desc";
};

const SORTS: string[] = ["name", "updated", "created", "status", "custom"];

export const Route = createFileRoute("/_authenticated/projects/")({
  validateSearch: (search: Partial<LibrarySearch>): LibrarySearch => {
    const rawSort = String(search.sort ?? "");
    const rawDir = String(search.dir ?? "");
    const folder = typeof search.folder === "string" && search.folder ? search.folder : undefined;
    return {
      ...(folder ? { folder } : {}),
      ...(SORTS.includes(rawSort) ? { sort: rawSort as LibrarySort } : {}),
      ...(rawDir === "asc" || rawDir === "desc" ? { dir: rawDir } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: "Projects — Open Field" },
      { name: "description", content: "Create and manage your Open Field mapping projects." },
      { property: "og:title", content: "Projects — Open Field" },
      { property: "og:description", content: "Your mapping projects in one place." },
    ],
  }),
  component: ProjectsPage,
});

function ProjectsPage() {
  const { folder } = Route.useSearch();
  const qc = useQueryClient();
  useEffect(() => {
    // Accept any map invites sent to this account's email.
    void supabase.rpc("claim_my_invites").then(({ data }) => {
      if (Number(data ?? 0) > 0) {
        toast.success(Number(data) === 1 ? "A map was shared with you" : `${data} maps were shared with you`);
        void qc.invalidateQueries({ queryKey: ["shared-projects"] });
      }
    });
  }, [qc]);
  return (
    <>
      <ProjectGallery mode="all" />
      {!folder && <SharedProjects />}
    </>
  );
}
