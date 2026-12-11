ALTER TABLE public.projects ADD COLUMN icon_mode text NOT NULL DEFAULT 'profile';
ALTER TABLE public.projects ADD COLUMN icon_path text;
ALTER TABLE public.projects ADD CONSTRAINT projects_icon_mode_check CHECK (icon_mode IN ('profile','custom','logo'));

CREATE OR REPLACE FUNCTION public.guard_project_update()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
DECLARE r integer;
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  r := public.project_role_rank(OLD.id);
  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id AND r < 5 THEN
    RAISE EXCEPTION 'Only the owner can transfer a map';
  END IF;
  IF r < 5 AND (NEW.folder_id IS DISTINCT FROM OLD.folder_id OR NEW.sort_order IS DISTINCT FROM OLD.sort_order) THEN
    NEW.folder_id := OLD.folder_id; NEW.sort_order := OLD.sort_order;
  END IF;
  IF r < 4 AND (
    NEW.status IS DISTINCT FROM OLD.status OR NEW.published_at IS DISTINCT FROM OLD.published_at
    OR NEW.published_slug IS DISTINCT FROM OLD.published_slug OR NEW.slug IS DISTINCT FROM OLD.slug
    OR NEW.comments_enabled IS DISTINCT FROM OLD.comments_enabled
    OR NEW.comments_require_approval IS DISTINCT FROM OLD.comments_require_approval
    OR NEW.comments_allow_shapes IS DISTINCT FROM OLD.comments_allow_shapes
    OR NEW.comment_categories IS DISTINCT FROM OLD.comment_categories
    OR NEW.embed_config IS DISTINCT FROM OLD.embed_config
    OR NEW.view_nav_enabled IS DISTINCT FROM OLD.view_nav_enabled
    OR NEW.icon_mode IS DISTINCT FROM OLD.icon_mode
    OR NEW.icon_path IS DISTINCT FROM OLD.icon_path
  ) THEN
    RAISE EXCEPTION 'Only the owner or an admin can change publishing and engagement settings';
  END IF;
  RETURN NEW;
END $function$;

CREATE POLICY "map icons read by collaborators" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'map-icons' AND ((storage.foldername(name))[1])::uuid IN (SELECT public.user_project_ids(1)));
CREATE POLICY "map icons insert by admins" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'map-icons' AND ((storage.foldername(name))[1])::uuid IN (SELECT public.user_project_ids(4)));
CREATE POLICY "map icons update by admins" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'map-icons' AND ((storage.foldername(name))[1])::uuid IN (SELECT public.user_project_ids(4)));
CREATE POLICY "map icons delete by admins" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'map-icons' AND ((storage.foldername(name))[1])::uuid IN (SELECT public.user_project_ids(4)));