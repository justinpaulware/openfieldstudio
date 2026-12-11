# Map icon: custom icon → owner's profile picture → Open Field logo

Yes, this makes sense. Today the title card on published maps shows an old placeholder (a stacked-layers icon in a yellow square), and there is no way to upload a profile picture yet, even though the account menu can already display one.

## What changes

1. **Profile picture for every account**
   - New "Profile picture" section in account settings (reached from the account menu): upload, replace, or remove.
   - Image is cropped square and shrunk in the browser before upload; the account menu shows it right away.

2. **Per-map icon in the Publish tab**
   - In the Main view card, a "Map icon" setting with three choices:
     - Use my profile picture (default)
     - Upload a custom icon for this map
     - Use the Open Field logo
   - Applies to all views of the map. Only the owner or an admin can change it, like other publishing settings.

3. **Published map title card**
   - Shows, in order: the map's custom icon → the owner's profile picture → the Open Field logo.
   - The old placeholder is removed everywhere it still appears.
   - When ownership transfers, the default follows the new owner's picture; a custom icon stays with the map.

## Technical details

- `projects.icon_mode` text (`profile` | `custom` | `logo`, default `profile`) and `projects.icon_path` text, nullable. Add both to the `guard_project_update` admin-only list.
- Profile pictures: existing private `avatars` bucket, path `<user_id>/avatar.jpg`; store path in `profiles.avatar_url`. Map icons: new private `map-icons` bucket, path `<project_id>/icon.jpg`, writes limited to rank ≥ 4 via `project_role_rank`.
- Published map loader resolves the icon server-side (only for published maps) and returns a short-lived signed URL, so private profile data and other avatars stay private.
- Replace `brand-mark.tsx` usage on public maps with a `MapIcon` component that falls back to `OpenFieldLogo`.
