<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Collaboration
- Map access is role-ranked (owner 5, admin 4, editor 3, moderator 2, viewer 1) via `project_role_rank` / `user_project_ids(min_rank)` in the database; RLS and the `guard_project_update`/`guard_view_publish` triggers enforce it, and `src/lib/project-roles.ts` mirrors it for UI. Why: permissions must hold even if the UI is bypassed.
- Collaborators are added/changed only through security-definer RPCs (`add_project_member` etc.) and shared maps are linked by project id, since slugs are unique only per owner.
- Invites: `create_project_invite` adds existing confirmed-email accounts directly, otherwise stores a token invite; `claim_my_invites` (run on /projects) attaches invites only to a confirmed matching email. Why: an invite must not be claimable by an unverified address.
- Ownership transfer goes through `transfer_project_ownership` (owner only, target must be a member, old owner becomes admin) and records the old public address in `project_slug_redirects`, which public map routes follow with a 301. Why: shared links must survive a transfer.
- Live editing: `src/hooks/use-live-project.ts` invalidates editor queries from realtime changes and tracks presence per layer; saves are last-write-wins. Why: map saves are small, so live refresh beats merge logic.
- Published map title icon: map custom icon, else owner profile picture (`profiles.avatar_url` path in private `avatars`), else Open Field logo; resolved server-side in `publish.server.ts` as a signed URL. Why: both buckets are private.
