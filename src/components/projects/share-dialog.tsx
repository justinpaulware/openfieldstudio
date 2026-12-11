import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Crown, Loader2, Mail, RefreshCw, Trash2, Users, X } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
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

  const isEmail = username.includes("@") && !username.trim().startsWith("@");
  const { data: invites } = useQuery({
    queryKey: ["project-invites", projectId],
    enabled: perms.canManageMembers && open,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("project_invites")
        .select("id, email, role, token, expires_at")
        .eq("project_id", projectId)
        .is("accepted_at", null)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
  const refreshInvites = () => qc.invalidateQueries({ queryKey: ["project-invites", projectId] });
  const copyLink = async (token: string) => {
    await navigator.clipboard.writeText(`${window.location.origin}/invite/${token}`);
    toast.success("Invite link copied");
  };

  const add = useMutation({
    mutationFn: async () => {
      if (isEmail) {
        const { data, error } = await supabase.rpc("create_project_invite", {
          _project_id: projectId,
          _email: username,
          _role: role,
        });
        if (error) throw error;
        return data as string | null;
      }
      const { error } = await supabase.rpc("add_project_member", {
        _project_id: projectId,
        _username: username,
        _role: role,
      });
      if (error) throw error;
      return null;
    },
    onSuccess: (token) => {
      if (token) {
        toast.success("Invite created — copy the link and send it to them");
        refreshInvites();
      } else {
        toast.success("Collaborator added");
      }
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

  const cancelInvite = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("cancel_project_invite", { _invite_id: id });
      if (error) throw error;
    },
    onSuccess: refreshInvites,
    onError: (e: Error) => toast.error(e.message),
  });
  const renewInvite = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("renew_project_invite", { _invite_id: id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Invite extended for 14 more days");
      refreshInvites();
    },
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
              ? "Add Open Field users by username, or invite anyone by email, and choose what they can do."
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
                placeholder="Username or email"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                aria-label="Username or email"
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
                {add.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : isEmail ? "Invite" : "Add"}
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
        {perms.canManageMembers && invites && invites.length > 0 && (
          <div className="space-y-1 border-t border-border pt-3">
            <div className="text-xs font-medium text-muted-foreground">Pending invites</div>
            {invites.map((i) => {
              const expired = new Date(i.expires_at) <= new Date();
              return (
                <div key={i.id} className="flex items-center gap-2 rounded-md px-1 py-1">
                  <Mail className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm">{i.email}</div>
                    <div className="text-xs text-muted-foreground">
                      {ROLE_LABELS[i.role as ProjectRole]} · {expired ? "Expired" : "Invited — pending"}
                    </div>
                  </div>
                  <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Copy invite link" title="Copy invite link" onClick={() => void copyLink(i.token)}>
                    <Copy className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Extend invite" title="Extend 14 days" onClick={() => renewInvite.mutate(i.id)}>
                    <RefreshCw className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Cancel invite" title="Cancel invite" onClick={() => cancelInvite.mutate(i.id)}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              );
            })}
          </div>
        )}

        {myRole === "owner" && members && members.some((m) => m.member_id) && (
          <TransferOwnership projectId={projectId} members={members.filter((m) => m.member_id)} onDone={() => setOpen(false)} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function TransferOwnership({
  projectId,
  members,
  onDone,
}: {
  projectId: string;
  members: Member[];
  onDone: () => void;
}) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [show, setShow] = useState(false);
  const [target, setTarget] = useState<string>("");
  const [confirm, setConfirm] = useState("");
  const { data: title = "" } = useQuery({
    queryKey: ["project-title", projectId],
    queryFn: async () => {
      const { data } = await supabase.from("projects").select("title").eq("id", projectId).maybeSingle();
      return data?.title ?? "";
    },
  });
  const transfer = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("transfer_project_ownership", {
        _project_id: projectId,
        _member_id: target,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Ownership transferred. You're now an Admin on this map.");
      onDone();
      await qc.invalidateQueries();
      void navigate({ to: "/projects/$projectSlug/map", params: { projectSlug: projectId } });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  if (!show) {
    return (
      <div className="border-t border-border pt-3">
        <Button variant="ghost" size="sm" className="h-8 gap-1.5 text-muted-foreground" onClick={() => setShow(true)}>
          <Crown className="h-4 w-4" />
          Transfer ownership
        </Button>
      </div>
    );
  }
  return (
    <div className="space-y-2 border-t border-border pt-3">
      <div className="text-sm font-medium">Transfer ownership</div>
      <p className="text-xs text-muted-foreground">
        The new owner takes over the map, including deleting it. You'll stay on as an Admin. If the
        map is published, its web address moves to their username, and the old address keeps
        redirecting.
      </p>
      <Select value={target} onValueChange={setTarget}>
        <SelectTrigger aria-label="New owner">
          <SelectValue placeholder="Choose a collaborator" />
        </SelectTrigger>
        <SelectContent>
          {members.map((m) => (
            <SelectItem key={m.member_id!} value={m.member_id!}>
              {m.display_name || m.username || "Unnamed user"}
              {m.username ? ` (@${m.username})` : ""}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Input
        placeholder={`Type "${title}" to confirm`}
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        aria-label="Confirm map name"
      />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={() => setShow(false)}>
          Cancel
        </Button>
        <Button
          variant="destructive"
          size="sm"
          disabled={!target || confirm.trim() !== title.trim() || transfer.isPending}
          onClick={() => transfer.mutate()}
        >
          {transfer.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Transfer"}
        </Button>
      </div>
    </div>
  );
}
