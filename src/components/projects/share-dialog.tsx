import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  assignableRoles,
  permissionsFor,
  type ProjectRole,
} from "@/lib/project-roles";

type Member = {
  member_id: string | null;
  user_id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  role: string;
};

type AssignableRole = Exclude<ProjectRole, "owner">;

export function useProjectMembers(projectId: string) {
  return useQuery({
    queryKey: ["project-members", projectId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("list_project_members", {
        _project_id: projectId,
      });
      if (error) throw error;
      return (data ?? []) as Member[];
    },
  });
}

function initials(m: Member) {
  const name = m.display_name || m.username || "?";
  return name.slice(0, 1).toUpperCase();
}

export function MemberAvatars({ projectId }: { projectId: string }) {
  const { data } = useProjectMembers(projectId);
  if (!data || data.length < 2) return null;
  const shown = data.slice(0, 4);
  return (
    <div className="flex -space-x-1.5">
      {shown.map((m) => (
        <span
          key={m.user_id}
          title={`${m.display_name || m.username || "Collaborator"} · ${ROLE_LABELS[m.role as ProjectRole] ?? m.role}`}
          className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-background bg-muted text-[10px] font-semibold text-foreground"
        >
          {initials(m)}
        </span>
      ))}
      {data.length > shown.length && (
        <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-background bg-muted text-[10px]">
          +{data.length - shown.length}
        </span>
      )}
    </div>
  );
}

export function ShareDialog({
  projectId,
  myRole,
  myUserId,
}: {
  projectId: string;
  myRole: ProjectRole | null;
  myUserId: string | null;
}) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [username, setUsername] = useState("");
  const roles = assignableRoles(myRole);
  const [role, setRole] = useState<AssignableRole>("editor");
  const perms = permissionsFor(myRole);
  const { data: members, isLoading } = useProjectMembers(projectId);

  const refresh = () => qc.invalidateQueries({ queryKey: ["project-members", projectId] });

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("add_project_member", {
        _project_id: projectId,
        _username: username,
        _role: role,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Collaborator added");
      setUsername("");
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const change = useMutation({
    mutationFn: async (args: { id: string; role: AssignableRole }) => {
      const { error } = await supabase.rpc("update_project_member", {
        _member_id: args.id,
        _role: args.role,
      });
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("remove_project_member", { _member_id: id });
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: (e: Error) => toast.error(e.message),
  });

  const canChange = (m: Member) =>
    perms.canManageMembers && m.member_id && (perms.canAssignAdmin || m.role !== "admin");

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 gap-1.5">
          <Users className="h-4 w-4" />
          Share
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Collaborators</DialogTitle>
          <DialogDescription>
            {perms.canManageMembers
              ? "Add Open Field users by username and choose what they can do."
              : "People who can work on this map."}
          </DialogDescription>
        </DialogHeader>

        {perms.canManageMembers && (
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (username.trim()) add.mutate();
            }}
          >
            <div className="flex gap-2">
              <Input
                placeholder="Username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                aria-label="Username"
              />
              <Select value={role} onValueChange={(v) => setRole(v as AssignableRole)}>
                <SelectTrigger className="w-36" aria-label="Role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {roles.map((r) => (
                    <SelectItem key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button type="submit" disabled={add.isPending || !username.trim()}>
                {add.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Add"}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">{ROLE_DESCRIPTIONS[role]}</p>
          </form>
        )}

        <div className="max-h-80 space-y-1 overflow-y-auto">
          {isLoading && <Loader2 className="mx-auto h-4 w-4 animate-spin text-muted-foreground" />}
          {members?.map((m) => (
            <div key={m.user_id} className="flex items-center gap-3 rounded-md px-1 py-1.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">
                {initials(m)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">
                  {m.display_name || m.username || "Unnamed user"}
                  {m.user_id === myUserId && (
                    <span className="ml-1 text-muted-foreground">(you)</span>
                  )}
                </div>
                {m.username && (
                  <div className="truncate text-xs text-muted-foreground">@{m.username}</div>
                )}
              </div>
              {canChange(m) ? (
                <>
                  <Select
                    value={m.role}
                    onValueChange={(v) => change.mutate({ id: m.member_id!, role: v as AssignableRole })}
                  >
                    <SelectTrigger className="h-8 w-32" aria-label="Change role">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {roles.map((r) => (
                        <SelectItem key={r} value={r}>
                          {ROLE_LABELS[r]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    aria-label="Remove collaborator"
                    onClick={() => remove.mutate(m.member_id!)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </>
              ) : (
                <span className="text-xs text-muted-foreground">
                  {ROLE_LABELS[m.role as ProjectRole] ?? m.role}
                </span>
              )}
              {!canChange(m) && m.member_id && m.user_id === myUserId && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8"
                  onClick={() => {
                    remove.mutate(m.member_id!, {
                      onSuccess: () => {
                        window.location.href = "/projects";
                      },
                    });
                  }}
                >
                  Leave
                </Button>
              )}
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
