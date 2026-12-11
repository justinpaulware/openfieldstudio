import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type PresenceUser = {
  user_id: string;
  name: string;
  layer_id: string | null;
};

/**
 * Live collaboration for the map editor: invalidates map queries when a
 * collaborator saves, and shares who is on the map and which layer they have open.
 */
export function useLiveProject(
  projectId: string,
  me: { id: string; name: string } | null,
  selectedLayerId: string | null,
) {
  const qc = useQueryClient();
  const [others, setOthers] = useState<PresenceUser[]>([]);
  const [channel, setChannel] = useState<ReturnType<typeof supabase.channel> | null>(null);

  useEffect(() => {
    if (!me) return;
    const refreshLayers = () => {
      void qc.invalidateQueries({ queryKey: ["layers", projectId] });
    };
    const ch = supabase.channel(`project-live:${projectId}`, {
      config: { presence: { key: me.id } },
    });
    ch.on("postgres_changes", { event: "*", schema: "public", table: "layers", filter: `project_id=eq.${projectId}` }, refreshLayers)
      .on("postgres_changes", { event: "*", schema: "public", table: "layer_styles" }, refreshLayers)
      .on("postgres_changes", { event: "*", schema: "public", table: "layer_folders", filter: `project_id=eq.${projectId}` }, () => {
        void qc.invalidateQueries({ queryKey: ["layer-folders", projectId] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "project_views", filter: `project_id=eq.${projectId}` }, () => {
        void qc.invalidateQueries({ queryKey: ["project-views", projectId] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "view_layers" }, () => {
        void qc.invalidateQueries({ queryKey: ["view-layers"] });
      })
      .on("presence", { event: "sync" }, () => {
        const state = ch.presenceState<PresenceUser>();
        const list: PresenceUser[] = [];
        for (const [key, metas] of Object.entries(state)) {
          const meta = metas[0];
          if (key !== me.id && meta) list.push({ user_id: meta.user_id, name: meta.name, layer_id: meta.layer_id });
        }
        setOthers(list);
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") setChannel(ch);
      });
    return () => {
      setChannel(null);
      void supabase.removeChannel(ch);
    };
  }, [projectId, me?.id, me?.name, qc]);

  useEffect(() => {
    if (!channel || !me) return;
    void channel.track({ user_id: me.id, name: me.name, layer_id: selectedLayerId });
  }, [channel, me?.id, me?.name, selectedLayerId]);

  const onSameLayer = useMemo(
    () => (selectedLayerId ? others.filter((o) => o.layer_id === selectedLayerId) : []),
    [others, selectedLayerId],
  );
  return { others, onSameLayer };
}
