import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Map as MapIcon, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { signThumbnails } from "@/lib/thumbnails";
import { ROLE_LABELS, type ProjectRole } from "@/lib/project-roles";
import { StatusChip } from "@/components/status-chip";

export function SharedProjects() {
  const { data } = useQuery({
    queryKey: ["shared-projects"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("list_shared_projects");
      if (error) throw error;
      return data ?? [];
    },
  });
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!data?.length) return;
    let cancelled = false;
    signThumbnails(data).then((m) => {
      if (!cancelled) setThumbs(m);
    });
    return () => {
      cancelled = true;
    };
  }, [data]);

  if (!data?.length) return null;
  return (
    <section className="mx-auto w-full max-w-7xl px-6 pb-16">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <Users className="h-4 w-4" /> Shared with me
      </h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {data.map((p) => (
          <Link
            key={p.id}
            to="/projects/$projectSlug"
            params={{ projectSlug: p.id }}
            className="group overflow-hidden rounded-lg border border-border bg-card transition-shadow hover:shadow-md"
          >
            <div className="flex aspect-[16/9] items-center justify-center bg-muted">
              {thumbs[p.id] ? (
                <img src={thumbs[p.id]} alt="" className="h-full w-full object-cover" />
              ) : (
                <MapIcon className="h-6 w-6 text-muted-foreground" />
              )}
            </div>
            <div className="space-y-1 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-medium">{p.title}</span>
                <StatusChip status={p.status} />
              </div>
              <div className="truncate text-xs text-muted-foreground">
                {ROLE_LABELS[p.role as ProjectRole] ?? p.role} · by{" "}
                {p.owner_display_name || (p.owner_username ? `@${p.owner_username}` : "another user")}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
