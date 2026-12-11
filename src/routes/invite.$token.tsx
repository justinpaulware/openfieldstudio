import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { OpenFieldLogo } from "@/components/open-field-logo";
import { supabase } from "@/integrations/supabase/client";
import { ROLE_LABELS, type ProjectRole } from "@/lib/project-roles";

export const Route = createFileRoute("/invite/$token")({
  head: () => ({
    meta: [
      { title: "Map invite — Open Field" },
      { name: "description", content: "You've been invited to collaborate on an Open Field map." },
      { property: "og:title", content: "Map invite — Open Field" },
      { property: "og:description", content: "Join a map on Open Field." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: InvitePage,
});

function InvitePage() {
  const { token } = Route.useParams();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const { data, isLoading } = useQuery({
    queryKey: ["invite", token],
    queryFn: async () => {
      const valid = /^[0-9a-f-]{36}$/i.test(token);
      const [{ data: info }, { data: auth }] = await Promise.all([
        valid ? supabase.rpc("get_invite_info", { _token: token }) : Promise.resolve({ data: [] }),
        supabase.auth.getUser(),
      ]);
      return { info: (info ?? [])[0] ?? null, signedIn: !!auth.user };
    },
  });

  async function accept() {
    setBusy(true);
    const { data: n, error } = await supabase.rpc("claim_my_invites");
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    if (!Number(n)) {
      toast.error("This invite was sent to a different email address than the one you're signed in with.");
      return;
    }
    toast.success("You've joined the map");
    void navigate({ to: "/projects" });
  }

  const info = data?.info;
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted px-4">
      <div className="w-full max-w-sm space-y-5 rounded-lg border border-border bg-background p-6 shadow-sm">
        <Link to="/" className="inline-flex items-center gap-2">
          <OpenFieldLogo className="h-7 w-7" />
          <span className="font-semibold">Open Field</span>
        </Link>
        {isLoading ? (
          <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />
        ) : !info ? (
          <p className="text-sm text-muted-foreground">This invite link isn't valid.</p>
        ) : info.accepted ? (
          <p className="text-sm text-muted-foreground">This invite has already been used.</p>
        ) : info.expired ? (
          <p className="text-sm text-muted-foreground">
            This invite has expired. Ask {info.inviter ?? "the map owner"} to send a new one.
          </p>
        ) : (
          <>
            <div className="space-y-1">
              <h1 className="text-lg font-semibold">Join “{info.project_title}”</h1>
              <p className="text-sm text-muted-foreground">
                {info.inviter ?? "Someone"} invited {info.email} as{" "}
                {ROLE_LABELS[info.role as ProjectRole] ?? info.role}.
              </p>
            </div>
            {data?.signedIn ? (
              <Button className="w-full" onClick={() => void accept()} disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Accept invite"}
              </Button>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">
                  Sign in or create an account with that email. The map will appear in your
                  projects.
                </p>
                <Button asChild className="w-full">
                  <Link to="/auth" search={{ mode: "signup" }}>Create account</Link>
                </Button>
                <Button asChild variant="outline" className="w-full">
                  <Link to="/auth" search={{ mode: "signin" }}>Sign in</Link>
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
