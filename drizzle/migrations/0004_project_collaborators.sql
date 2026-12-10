CREATE TYPE public.project_role AS ENUM ('admin', 'editor', 'moderator', 'viewer');

CREATE TABLE public.project_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  role public.project_role NOT NULL DEFAULT 'viewer',
  invited_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, user_id)
);
CREATE INDEX project_members_user_idx ON public.project_members (user_id, project_id);

GRANT SELECT, DELETE ON public.project_members TO authenticated;
GRANT ALL ON public.project_members TO service_role;
ALTER TABLE public.project_members ENABLE ROW LEVEL SECURITY;

-- Rank of the caller on a project: owner 5, admin 4, editor 3, moderator 2, viewer 1, none 0
CREATE OR REPLACE FUNCTION public.project_role_rank(_project_id uuid)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE
    WHEN EXISTS (SELECT 1 FROM public.projects WHERE id = _project_id AND owner_id = auth.uid()) THEN 5
    ELSE COALESCE((
      SELECT CASE m.role WHEN 'admin' THEN 4 WHEN 'editor' THEN 3 WHEN 'moderator' THEN 2 ELSE 1 END
      FROM public.project_members m WHERE m.project_id = _project_id AND m.user_id = auth.uid()
    ), 0)
  END
$$;

CREATE OR REPLACE FUNCTION public.user_project_ids(_min_rank integer)
RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id FROM public.projects WHERE owner_id = auth.uid()
  UNION
  SELECT m.project_id FROM public.project_members m
  WHERE m.user_id = auth.uid()
    AND (CASE m.role WHEN 'admin' THEN 4 WHEN 'editor' THEN 3 WHEN 'moderator' THEN 2 ELSE 1 END) >= _min_rank
$$;

REVOKE EXECUTE ON FUNCTION public.project_role_rank(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.project_role_rank(uuid) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.user_project_ids(integer) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.user_project_ids(integer) TO authenticated, service_role;

CREATE POLICY "Members see collaborators of their maps" ON public.project_members
FOR SELECT TO authenticated
USING (user_id = (select auth.uid()) OR project_id IN (select public.user_project_ids(1)));
CREATE POLICY "Members can leave a map" ON public.project_members
FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

-- Collaborator management RPCs
CREATE OR REPLACE FUNCTION public.add_project_member(_project_id uuid, _username text, _role public.project_role)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r integer := public.project_role_rank(_project_id); target uuid;
BEGIN
  IF r < 4 THEN RAISE EXCEPTION 'Only the owner or an admin can add collaborators'; END IF;
  IF _role = 'admin' AND r < 5 THEN RAISE EXCEPTION 'Only the owner can add admins'; END IF;
  SELECT id INTO target FROM public.profiles WHERE lower(username) = lower(trim(both '@' from trim(_username)));
  IF target IS NULL THEN RAISE EXCEPTION 'No Open Field user with that username'; END IF;
  IF EXISTS (SELECT 1 FROM public.projects WHERE id = _project_id AND owner_id = target) THEN
    RAISE EXCEPTION 'That person already owns this map';
  END IF;
  IF r < 5 AND EXISTS (SELECT 1 FROM public.project_members WHERE project_id = _project_id AND user_id = target AND role = 'admin') THEN
    RAISE EXCEPTION 'Only the owner can change an admin';
  END IF;
  INSERT INTO public.project_members (project_id, user_id, role, invited_by)
  VALUES (_project_id, target, _role, auth.uid())
  ON CONFLICT (project_id, user_id) DO UPDATE SET role = EXCLUDED.role;
END $$;

CREATE OR REPLACE FUNCTION public.update_project_member(_member_id uuid, _role public.project_role)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE m public.project_members; r integer;
BEGIN
  SELECT * INTO m FROM public.project_members WHERE id = _member_id;
  IF m.id IS NULL THEN RAISE EXCEPTION 'Collaborator not found'; END IF;
  r := public.project_role_rank(m.project_id);
  IF r < 4 THEN RAISE EXCEPTION 'Only the owner or an admin can change roles'; END IF;
  IF r < 5 AND (m.role = 'admin' OR _role = 'admin') THEN RAISE EXCEPTION 'Only the owner can change admins'; END IF;
  UPDATE public.project_members SET role = _role WHERE id = _member_id;
END $$;

CREATE OR REPLACE FUNCTION public.remove_project_member(_member_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE m public.project_members; r integer;
BEGIN
  SELECT * INTO m FROM public.project_members WHERE id = _member_id;
  IF m.id IS NULL THEN RETURN; END IF;
  r := public.project_role_rank(m.project_id);
  IF m.user_id <> auth.uid() THEN
    IF r < 4 THEN RAISE EXCEPTION 'Only the owner or an admin can remove collaborators'; END IF;
    IF r < 5 AND m.role = 'admin' THEN RAISE EXCEPTION 'Only the owner can remove admins'; END IF;
  END IF;
  DELETE FROM public.project_members WHERE id = _member_id;
END $$;

CREATE OR REPLACE FUNCTION public.list_project_members(_project_id uuid)
RETURNS TABLE (member_id uuid, user_id uuid, username text, display_name text, avatar_url text, role text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT NULL::uuid, p.owner_id, pr.username, pr.display_name, pr.avatar_url, 'owner'
  FROM public.projects p LEFT JOIN public.profiles pr ON pr.id = p.owner_id
  WHERE p.id = _project_id AND public.project_role_rank(_project_id) >= 1
  UNION ALL
  SELECT m.id, m.user_id, pr.username, pr.display_name, pr.avatar_url, m.role::text
  FROM public.project_members m LEFT JOIN public.profiles pr ON pr.id = m.user_id
  WHERE m.project_id = _project_id AND public.project_role_rank(_project_id) >= 1
$$;

CREATE OR REPLACE FUNCTION public.list_shared_projects()
RETURNS TABLE (id uuid, title text, description text, slug text, status public.project_status, thumbnail_url text, updated_at timestamptz, role text, owner_username text, owner_display_name text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.id, p.title, p.description, p.slug, p.status, p.thumbnail_url, p.updated_at, m.role::text, pr.username, pr.display_name
  FROM public.project_members m
  JOIN public.projects p ON p.id = m.project_id
  LEFT JOIN public.profiles pr ON pr.id = p.owner_id
  WHERE m.user_id = auth.uid()
  ORDER BY p.updated_at DESC
$$;

REVOKE EXECUTE ON FUNCTION public.add_project_member(uuid, text, public.project_role) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.update_project_member(uuid, public.project_role) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.remove_project_member(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.list_project_members(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.list_shared_projects() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.add_project_member(uuid, text, public.project_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_project_member(uuid, public.project_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_project_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_project_members(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_shared_projects() TO authenticated;

-- projects
DROP POLICY "Owners can view their own projects" ON public.projects;
CREATE POLICY "Owners and collaborators can view projects" ON public.projects
FOR SELECT TO authenticated USING (id IN (select public.user_project_ids(1)));
DROP POLICY "Owners can update their own projects" ON public.projects;
CREATE POLICY "Owners and editors can update projects" ON public.projects
FOR UPDATE TO authenticated
USING (id IN (select public.user_project_ids(3)))
WITH CHECK (id IN (select public.user_project_ids(3)));

CREATE OR REPLACE FUNCTION public.guard_project_update()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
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
  ) THEN
    RAISE EXCEPTION 'Only the owner or an admin can change publishing and engagement settings';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER projects_guard_update BEFORE UPDATE ON public.projects
FOR EACH ROW EXECUTE FUNCTION public.guard_project_update();

CREATE OR REPLACE FUNCTION public.guard_view_publish()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF (NEW.status IS DISTINCT FROM OLD.status OR NEW.published_at IS DISTINCT FROM OLD.published_at
      OR NEW.embed_config IS DISTINCT FROM OLD.embed_config)
     AND public.project_role_rank(OLD.project_id) < 4 THEN
    RAISE EXCEPTION 'Only the owner or an admin can publish views';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER project_views_guard_publish BEFORE UPDATE ON public.project_views
FOR EACH ROW EXECUTE FUNCTION public.guard_view_publish();

-- layers
DROP POLICY "Owners manage layers in their projects" ON public.layers;
CREATE POLICY "Collaborators view layers" ON public.layers FOR SELECT TO authenticated
USING (project_id IN (select public.user_project_ids(1)));
CREATE POLICY "Editors insert layers" ON public.layers FOR INSERT TO authenticated
WITH CHECK (project_id IN (select public.user_project_ids(3)));
CREATE POLICY "Editors update layers" ON public.layers FOR UPDATE TO authenticated
USING (project_id IN (select public.user_project_ids(3))) WITH CHECK (project_id IN (select public.user_project_ids(3)));
CREATE POLICY "Editors delete layers" ON public.layers FOR DELETE TO authenticated
USING (project_id IN (select public.user_project_ids(3)));

-- layer_folders
DROP POLICY "Owners manage folders in their projects" ON public.layer_folders;
CREATE POLICY "Collaborators view layer folders" ON public.layer_folders FOR SELECT TO authenticated
USING (project_id IN (select public.user_project_ids(1)));
CREATE POLICY "Editors insert layer folders" ON public.layer_folders FOR INSERT TO authenticated
WITH CHECK (project_id IN (select public.user_project_ids(3)));
CREATE POLICY "Editors update layer folders" ON public.layer_folders FOR UPDATE TO authenticated
USING (project_id IN (select public.user_project_ids(3))) WITH CHECK (project_id IN (select public.user_project_ids(3)));
CREATE POLICY "Editors delete layer folders" ON public.layer_folders FOR DELETE TO authenticated
USING (project_id IN (select public.user_project_ids(3)));

-- project_views
DROP POLICY "Owners manage views in their projects" ON public.project_views;
CREATE POLICY "Collaborators view views" ON public.project_views FOR SELECT TO authenticated
USING (project_id IN (select public.user_project_ids(1)));
CREATE POLICY "Editors insert views" ON public.project_views FOR INSERT TO authenticated
WITH CHECK (project_id IN (select public.user_project_ids(3)));
CREATE POLICY "Editors update views" ON public.project_views FOR UPDATE TO authenticated
USING (project_id IN (select public.user_project_ids(3))) WITH CHECK (project_id IN (select public.user_project_ids(3)));
CREATE POLICY "Editors delete views" ON public.project_views FOR DELETE TO authenticated
USING (project_id IN (select public.user_project_ids(3)));

-- layer_styles
DROP POLICY "Owners manage styles in their projects" ON public.layer_styles;
CREATE POLICY "Collaborators view styles" ON public.layer_styles FOR SELECT TO authenticated
USING (layer_id IN (select l.id from public.layers l where l.project_id IN (select public.user_project_ids(1))));
CREATE POLICY "Editors insert styles" ON public.layer_styles FOR INSERT TO authenticated
WITH CHECK (layer_id IN (select l.id from public.layers l where l.project_id IN (select public.user_project_ids(3))));
CREATE POLICY "Editors update styles" ON public.layer_styles FOR UPDATE TO authenticated
USING (layer_id IN (select l.id from public.layers l where l.project_id IN (select public.user_project_ids(3))))
WITH CHECK (layer_id IN (select l.id from public.layers l where l.project_id IN (select public.user_project_ids(3))));
CREATE POLICY "Editors delete styles" ON public.layer_styles FOR DELETE TO authenticated
USING (layer_id IN (select l.id from public.layers l where l.project_id IN (select public.user_project_ids(3))));

-- view_layers
DROP POLICY "Owners manage view layers in their projects" ON public.view_layers;
CREATE POLICY "Collaborators view view layers" ON public.view_layers FOR SELECT TO authenticated
USING (view_id IN (select v.id from public.project_views v where v.project_id IN (select public.user_project_ids(1))));
CREATE POLICY "Editors insert view layers" ON public.view_layers FOR INSERT TO authenticated
WITH CHECK (view_id IN (select v.id from public.project_views v where v.project_id IN (select public.user_project_ids(3))));
CREATE POLICY "Editors update view layers" ON public.view_layers FOR UPDATE TO authenticated
USING (view_id IN (select v.id from public.project_views v where v.project_id IN (select public.user_project_ids(3))))
WITH CHECK (view_id IN (select v.id from public.project_views v where v.project_id IN (select public.user_project_ids(3))));
CREATE POLICY "Editors delete view layers" ON public.view_layers FOR DELETE TO authenticated
USING (view_id IN (select v.id from public.project_views v where v.project_id IN (select public.user_project_ids(3))));

-- comments
DROP POLICY "Owners manage comments on their projects" ON public.comments;
CREATE POLICY "Collaborators view comments" ON public.comments FOR SELECT TO authenticated
USING (project_id IN (select public.user_project_ids(1)));
CREATE POLICY "Moderators update comments" ON public.comments FOR UPDATE TO authenticated
USING (project_id IN (select public.user_project_ids(2))) WITH CHECK (project_id IN (select public.user_project_ids(2)));
CREATE POLICY "Moderators delete comments" ON public.comments FOR DELETE TO authenticated
USING (project_id IN (select public.user_project_ids(2)));
-- Moderators may also insert (e.g. imports) on unpublished maps
CREATE POLICY "Moderators insert comments" ON public.comments FOR INSERT TO authenticated
WITH CHECK (project_id IN (select public.user_project_ids(2)));

-- comment_replies
DROP POLICY "Owners manage replies on their projects" ON public.comment_replies;
CREATE POLICY "Collaborators view replies" ON public.comment_replies FOR SELECT TO authenticated
USING (project_id IN (select public.user_project_ids(1)));
CREATE POLICY "Moderators insert replies" ON public.comment_replies FOR INSERT TO authenticated
WITH CHECK (project_id IN (select public.user_project_ids(2)));
CREATE POLICY "Moderators update replies" ON public.comment_replies FOR UPDATE TO authenticated
USING (project_id IN (select public.user_project_ids(2))) WITH CHECK (project_id IN (select public.user_project_ids(2)));
CREATE POLICY "Moderators delete replies" ON public.comment_replies FOR DELETE TO authenticated
USING (project_id IN (select public.user_project_ids(2)));

-- comment_reactions
DROP POLICY "Owners manage reactions on their projects" ON public.comment_reactions;
CREATE POLICY "Moderators delete reactions" ON public.comment_reactions FOR DELETE TO authenticated
USING (comment_id IN (select c.id from public.comments c where c.project_id IN (select public.user_project_ids(2))));

-- pending comments: moderators and above are trusted
CREATE OR REPLACE FUNCTION public.force_pending_comment()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
DECLARE
  is_team boolean;
  needs_review boolean;
  incoming_type text;
BEGIN
  SELECT p.comments_require_approval INTO needs_review FROM public.projects p WHERE p.id = NEW.project_id;
  is_team := auth.uid() IS NOT NULL AND public.project_role_rank(NEW.project_id) >= 2;

  IF NOT is_team THEN
    NEW.status = CASE WHEN COALESCE(needs_review, false)
      THEN 'pending'::comment_status ELSE 'approved'::comment_status END;
  END IF;

  incoming_type := NULLIF(NEW.geometry->>'type', '');
  IF incoming_type IS NULL OR incoming_type = 'Point' THEN
    NEW.geometry = jsonb_build_object('type', 'Point', 'coordinates', jsonb_build_array(NEW.lng, NEW.lat));
    NEW.geometry_type = 'Point';
  ELSE
    NEW.geometry_type = incoming_type;
  END IF;
  RETURN NEW;
END;
$function$;

-- storage: datasets
DROP POLICY "Owners read their dataset files" ON storage.objects;
CREATE POLICY "Owners and collaborators read dataset files" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'datasets' AND (
  (storage.foldername(name))[1] = (select auth.uid())::text
  OR name IN (select l.storage_path from public.layers l where l.project_id IN (select public.user_project_ids(1)))
));
DROP POLICY "Owners update their dataset files" ON storage.objects;
CREATE POLICY "Owners and editors update dataset files" ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'datasets' AND (
  (storage.foldername(name))[1] = (select auth.uid())::text
  OR name IN (select l.storage_path from public.layers l where l.project_id IN (select public.user_project_ids(3)))
));

-- storage: thumbnails
DROP POLICY "Owners read their project thumbnails" ON storage.objects;
CREATE POLICY "Collaborators read project thumbnails" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'project-thumbnails' AND (storage.foldername(name))[1] IN (select x::text from public.user_project_ids(1) x));
DROP POLICY "Owners write their project thumbnails" ON storage.objects;
CREATE POLICY "Editors write project thumbnails" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'project-thumbnails' AND (storage.foldername(name))[1] IN (select x::text from public.user_project_ids(3) x));
DROP POLICY "Owners update their project thumbnails" ON storage.objects;
CREATE POLICY "Editors update project thumbnails" ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'project-thumbnails' AND (storage.foldername(name))[1] IN (select x::text from public.user_project_ids(3) x));
DROP POLICY "Owners delete their project thumbnails" ON storage.objects;
CREATE POLICY "Editors delete project thumbnails" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'project-thumbnails' AND (storage.foldername(name))[1] IN (select x::text from public.user_project_ids(3) x));

-- storage: comment photos
DROP POLICY "Owners read their comment photos" ON storage.objects;
CREATE POLICY "Collaborators read comment photos" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'comment-photos' AND (storage.foldername(name))[1] IN (select x::text from public.user_project_ids(1) x));
DROP POLICY "Owners delete their comment photos" ON storage.objects;
CREATE POLICY "Moderators delete comment photos" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'comment-photos' AND (storage.foldername(name))[1] IN (select x::text from public.user_project_ids(2) x));