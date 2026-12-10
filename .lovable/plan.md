# Map collaboration with permission levels

## What it looks like

**Sharing a map (owner):** a "Share" button in the map editor header opens a dialog:
- Invite by email or Open Field username.
- Pick a role for each person; change or remove it any time.
- See pending invites (resend / cancel).

**Roles** (each includes everything below it):

| Role | Can do |
|---|---|
| Owner | Everything, including delete the map, transfer ownership, manage collaborators |
| Admin | Edit + publish/unpublish, change Publish & Engagement settings, invite Editors/Viewers |
| Editor | Add/edit/delete layers, styles, labels, popups, folders, views; moderate comments. Cannot publish or share |
| Commenter-moderator (optional) | Only the Engagement tab: approve, hide, edit, reply to comments |
| Viewer | Open the draft map in the editor read-only (good for reviewing before publishing) |

**Collaborator experience:**
- Invite email with a link; accepting adds the map to a "Shared with me" section of the dashboard.
- Shared maps show a small avatar stack and the person's role in the editor header.
- Controls they can't use are hidden or disabled with a tooltip ("Only admins can publish").
- Public URL stays under the owner's username.

**Not in this first version:** live cursors / simultaneous editing. Edits save as today; if two people edit the same layer, the last save wins. A "last edited by X, 2 min ago" note on layers reduces surprises. Live presence can come later.

## Steps
1. Database: collaborators table + invites table, role-check helper, update access rules on every map table so collaborators get access by role.
2. Share dialog in the editor (invite, change role, remove, pending invites).
3. Invite acceptance page and invite email.
4. Dashboard "Shared with me" section and role badge.
5. Role-aware editor: hide/disable actions per role in Map, Publish, Engagement tabs; Duplicate available to Editor+ (copy belongs to the duplicator).
6. Tests for each role's allowed/denied actions.

## Technical details
- `project_members (project_id, user_id, role project_role, invited_by, created_at)`, unique (project_id, user_id); enum `project_role`: admin, editor, moderator, viewer. Owner stays `projects.owner_id`.
- `project_invites (project_id, email, role, token, expires_at, accepted_at)`; acceptance via authenticated server function that matches the signed-in email and inserts the member row.
- `SECURITY DEFINER` helper `project_role_rank(project_id)` returning the caller's rank (owner 5 … viewer 1); policies on projects, layers, layer_styles, layer_folders, project_views, view_layers, comments/replies (owner management), and storage objects for layer data/photos use `rank >= N`, written as `project_id in (select ...)` for performance.
- Publish/unpublish and engagement settings enforced in the database (Admin+), not just hidden in UI.
- Storage paths stay under the owner's folder; storage policies extended to members by project.
- Invite emails through Lovable's built-in email sending.
