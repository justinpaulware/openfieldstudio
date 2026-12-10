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
