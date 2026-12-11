CREATE TABLE public.project_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  email text NOT NULL,
  role public.project_role NOT NULL DEFAULT 'viewer',
  token uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  invited_by uuid,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '14 days',
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX project_invites_project_idx ON public.project_invites (project_id);
CREATE INDEX project_invites_email_idx ON public.project_invites (lower(email));
ALTER TABLE public.project_invites ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.project_invites TO authenticated;
GRANT ALL ON public.project_invites TO service_role;
CREATE POLICY "Admins see invites of their maps" ON public.project_invites
FOR SELECT TO authenticated USING (project_id IN (select public.user_project_ids(4)));

CREATE OR REPLACE FUNCTION public.create_project_invite(_project_id uuid, _email text, _role public.project_role)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r integer := public.project_role_rank(_project_id); e text := lower(trim(_email)); t uuid; existing uuid;
BEGIN
  IF r < 4 THEN RAISE EXCEPTION 'Only the owner or an admin can invite collaborators'; END IF;
  IF _role = 'admin' AND r < 5 THEN RAISE EXCEPTION 'Only the owner can invite admins'; END IF;
  IF e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN RAISE EXCEPTION 'Enter a valid email address'; END IF;
  SELECT u.id INTO existing FROM auth.users u WHERE lower(u.email) = e AND u.email_confirmed_at IS NOT NULL;
  IF existing IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM public.projects WHERE id = _project_id AND owner_id = existing) THEN
      RAISE EXCEPTION 'That person already owns this map';
    END IF;
    IF r < 5 AND EXISTS (SELECT 1 FROM public.project_members WHERE project_id = _project_id AND user_id = existing AND role = 'admin') THEN
      RAISE EXCEPTION 'Only the owner can change an admin';
    END IF;
    INSERT INTO public.project_members (project_id, user_id, role, invited_by)
    VALUES (_project_id, existing, _role, auth.uid())
    ON CONFLICT (project_id, user_id) DO UPDATE SET role = EXCLUDED.role;
    RETURN NULL;
  END IF;
  DELETE FROM public.project_invites WHERE project_id = _project_id AND lower(email) = e AND accepted_at IS NULL;
  INSERT INTO public.project_invites (project_id, email, role, invited_by)
  VALUES (_project_id, e, _role, auth.uid()) RETURNING token INTO t;
  RETURN t;
END $$;

CREATE OR REPLACE FUNCTION public.cancel_project_invite(_invite_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE i public.project_invites;
BEGIN
  SELECT * INTO i FROM public.project_invites WHERE id = _invite_id;
  IF i.id IS NULL THEN RETURN; END IF;
  IF public.project_role_rank(i.project_id) < 4 THEN RAISE EXCEPTION 'Not allowed'; END IF;
  DELETE FROM public.project_invites WHERE id = _invite_id;
END $$;

CREATE OR REPLACE FUNCTION public.renew_project_invite(_invite_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE i public.project_invites;
BEGIN
  SELECT * INTO i FROM public.project_invites WHERE id = _invite_id;
  IF i.id IS NULL OR public.project_role_rank(i.project_id) < 4 THEN RAISE EXCEPTION 'Not allowed'; END IF;
  UPDATE public.project_invites SET expires_at = now() + interval '14 days' WHERE id = _invite_id;
  RETURN i.token;
END $$;

-- Claims every open invite addressed to the caller's confirmed email.
CREATE OR REPLACE FUNCTION public.claim_my_invites()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE e text; n integer := 0; i public.project_invites;
BEGIN
  SELECT lower(u.email) INTO e FROM auth.users u WHERE u.id = auth.uid() AND u.email_confirmed_at IS NOT NULL;
  IF e IS NULL THEN RETURN 0; END IF;
  FOR i IN SELECT * FROM public.project_invites WHERE lower(email) = e AND accepted_at IS NULL AND expires_at > now() LOOP
    IF NOT EXISTS (SELECT 1 FROM public.projects WHERE id = i.project_id AND owner_id = auth.uid()) THEN
      INSERT INTO public.project_members (project_id, user_id, role, invited_by)
      VALUES (i.project_id, auth.uid(), i.role, i.invited_by)
      ON CONFLICT (project_id, user_id) DO NOTHING;
      n := n + 1;
    END IF;
    UPDATE public.project_invites SET accepted_at = now() WHERE id = i.id;
  END LOOP;
  RETURN n;
END $$;

-- Public-safe lookup for the invite landing page.
CREATE OR REPLACE FUNCTION public.get_invite_info(_token uuid)
RETURNS TABLE (project_title text, inviter text, role text, email text, expired boolean, accepted boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.title, coalesce(pr.display_name, pr.username), i.role::text,
         regexp_replace(i.email, '^(.).*(@.*)$', '\1•••\2'),
         i.expires_at <= now(), i.accepted_at IS NOT NULL
  FROM public.project_invites i
  JOIN public.projects p ON p.id = i.project_id
  LEFT JOIN public.profiles pr ON pr.id = i.invited_by
  WHERE i.token = _token
$$;

-- Ownership transfer
CREATE TABLE public.project_slug_redirects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  old_owner_id uuid NOT NULL,
  old_slug text NOT NULL,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (old_owner_id, old_slug)
);
CREATE INDEX project_slug_redirects_project_idx ON public.project_slug_redirects (project_id);
ALTER TABLE public.project_slug_redirects ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.project_slug_redirects TO anon, authenticated;
GRANT ALL ON public.project_slug_redirects TO service_role;
CREATE POLICY "Redirects to published maps are public" ON public.project_slug_redirects
FOR SELECT TO anon, authenticated
USING (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id AND p.status = 'published'));

CREATE OR REPLACE FUNCTION public.transfer_project_ownership(_project_id uuid, _member_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.projects; m public.project_members; new_slug text; new_pub text; n integer := 1;
BEGIN
  SELECT * INTO p FROM public.projects WHERE id = _project_id;
  IF p.id IS NULL OR p.owner_id <> auth.uid() THEN RAISE EXCEPTION 'Only the owner can transfer this map'; END IF;
  SELECT * INTO m FROM public.project_members WHERE id = _member_id AND project_id = _project_id;
  IF m.id IS NULL THEN RAISE EXCEPTION 'Pick an existing collaborator'; END IF;
  new_slug := p.slug;
  WHILE EXISTS (SELECT 1 FROM public.projects WHERE owner_id = m.user_id AND slug = new_slug) LOOP
    n := n + 1; new_slug := p.slug || '-' || n;
  END LOOP;
  new_pub := p.published_slug;
  IF new_pub IS NOT NULL THEN
    n := 1;
    WHILE EXISTS (SELECT 1 FROM public.projects WHERE owner_id = m.user_id AND published_slug = new_pub) LOOP
      n := n + 1; new_pub := p.published_slug || '-' || n;
    END LOOP;
    INSERT INTO public.project_slug_redirects (old_owner_id, old_slug, project_id)
    VALUES (p.owner_id, p.published_slug, p.id)
    ON CONFLICT (old_owner_id, old_slug) DO UPDATE SET project_id = EXCLUDED.project_id;
  END IF;
  DELETE FROM public.project_members WHERE id = m.id;
  ALTER TABLE public.projects DISABLE TRIGGER USER;
  UPDATE public.projects SET owner_id = m.user_id, slug = new_slug, published_slug = new_pub, folder_id = NULL WHERE id = p.id;
  ALTER TABLE public.projects ENABLE TRIGGER USER;
  INSERT INTO public.project_members (project_id, user_id, role, invited_by)
  VALUES (p.id, p.owner_id, 'admin', m.user_id);
  RETURN new_slug;
END $$;

REVOKE EXECUTE ON FUNCTION public.create_project_invite(uuid, text, public.project_role) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.cancel_project_invite(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.renew_project_invite(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.claim_my_invites() FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.transfer_project_ownership(uuid, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.create_project_invite(uuid, text, public.project_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_project_invite(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.renew_project_invite(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_my_invites() TO authenticated;
GRANT EXECUTE ON FUNCTION public.transfer_project_ownership(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_invite_info(uuid) TO anon, authenticated;

ALTER TABLE public.layers REPLICA IDENTITY FULL;
ALTER TABLE public.layer_styles REPLICA IDENTITY FULL;
ALTER TABLE public.layer_folders REPLICA IDENTITY FULL;
ALTER TABLE public.project_views REPLICA IDENTITY FULL;
ALTER TABLE public.view_layers REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.layers, public.layer_styles, public.layer_folders, public.project_views, public.view_layers;