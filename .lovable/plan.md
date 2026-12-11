# Email invites, ownership transfer, and simultaneous editing

## Answers to your questions

**Is View-only useful?** Yes, keep it. It suits clients, funders, supervisors or community partners who should review a draft map before it's published, without any risk of them changing it. It also gives you a safe "try before granting Editor" step. It costs nothing to keep. The one rough edge (zoom buttons greyed out) gets fixed below.

**How hard are simultaneous edits?** There are three levels:
1. **Live presence + "someone changed this" warnings** (small): you see who else is on the map and what they're working on. If you try to save a layer someone else changed after you opened it, you get "Justin changed this layer — reload or overwrite?" instead of silently overwriting it.
2. **Live updates** (medium): when a collaborator saves a style, layer, folder or view, it shows up on everyone's screen within a second, with no reload.
3. **Google-Docs-style co-editing of the same style panel** (large, not recommended now): this needs merging keystroke by keystroke. It's a lot of work, and map edits are short saves, so 1 and 2 cover nearly all real conflicts.

The plan builds 1 and 2.

## 1. Email invites
- In the Share window, type a username **or an email address**, pick a role, and click Invite.
- If the email already belongs to an Open Field account, that person is added right away and gets an email saying the map was shared with them.
- If not, they get an invite email with a link. They sign up or sign in, and the invite attaches to their account automatically. The role you picked is applied.
- Pending invites show in the Share window as "Invited — pending", with Resend and Cancel buttons. Invites expire after 14 days.
- An invite link works only for the email it was sent to.
- **Prerequisite:** the email sending address on your domain (for example notify.openfield.nu) must be set up first. This takes a few minutes in the setup dialog plus DNS verification.

## 2. Ownership transfer
- The owner sees "Transfer ownership" in the Share window, and can only pick an existing collaborator.
- A confirmation step makes you type the map name.
- The new owner takes over the map. You stay on as Admin, and can leave afterwards.
- Its public web address changes to the new owner's username. The old address redirects to the new one so shared links keep working.
- The new owner gets an email letting them know.

## 3. View-only polish
- Zoom, location and basemap buttons stay usable for Viewers. Only editing controls are disabled.
- A small "View only" banner, with the owner's name.

## 4. Simultaneous editing (levels 1 and 2)
- Avatars show who is on the map now, and which layer each person has open.
- Collaborators' saves to layers, styles, labels, popups, folders and views appear live for everyone.
- Before saving, the app checks whether someone else changed that item since you opened it, and asks: reload or overwrite.

## Technical details
- New `project_invites` table (project_id, email, role, token hash, invited_by, expires_at, accepted_at). RLS: Admin+ can read and manage invites for their projects. Security-definer RPCs: `create_project_invite`, `accept_project_invite(token)` (checks auth email matches), `cancel_project_invite`. Invites also auto-accept on sign-in when the email matches.
- Emails: scaffold app email templates (`project-shared`, `project-invite`, `ownership-transferred`), sent from server functions after the RPC succeeds. Idempotency keys come from the invite or member id.
- New `/invite/$token` route handles the sign-up/sign-in redirect.
- `transfer_project_ownership(_project_id, _new_owner)` security-definer RPC: owner only, the target must be a member. It swaps owner_id, demotes the old owner to admin, and checks for a slug collision under the new owner. A new `project_slug_redirects` table makes old public URLs redirect.
- Realtime: Supabase presence channel per project, plus postgres_changes on layers, layer_styles, layer_folders, views and view_layers (added to the realtime publication), so editor queries update live.
- Conflict check: compare `updated_at` at save time (optimistic concurrency) in the update calls.
- Update the AGENTS.md and collaboration memory with the invite and transfer rules.
