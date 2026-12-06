BEGIN;
SET LOCAL lock_timeout = '5s';

-- Owner management policies remain in place. Invitees must use the scoped RPCs.
DROP POLICY IF EXISTS team_invitations_public_read ON public.team_invitations;
DROP POLICY IF EXISTS team_invitations_update_accept ON public.team_invitations;
DROP POLICY IF EXISTS team_members_accept_invite ON public.team_members;

CREATE OR REPLACE FUNCTION public.storvo_team_invitation_preview(p_token text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE result jsonb;
BEGIN
  IF auth.uid() IS NULL OR p_token IS NULL OR length(p_token) NOT BETWEEN 16 AND 256 THEN RETURN NULL; END IF;
  SELECT jsonb_build_object('store_name',s.name,'logo_url',s.logo_url,'role',i.role,'expires_at',i.expires_at)
  INTO result
  FROM public.team_invitations i
  JOIN public.stores s ON s.id=i.store_id AND s.is_active
  JOIN auth.users u ON u.id=auth.uid() AND u.email_confirmed_at IS NOT NULL
  WHERE i.token::text=p_token AND i.status='pending' AND i.expires_at>now()
    AND lower(trim(i.email))=lower(trim(u.email))
    AND i.role::text IN ('admin','customer_support','operations','developer_support')
  LIMIT 1;
  RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.storvo_team_invitation_preview(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_team_invitation_preview(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.storvo_accept_team_invitation(p_token text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE invite public.team_invitations%ROWTYPE; verified_email text;
BEGIN
  IF auth.uid() IS NULL OR p_token IS NULL OR length(p_token) NOT BETWEEN 16 AND 256 THEN RAISE EXCEPTION 'Invitation unavailable'; END IF;
  SELECT lower(trim(u.email)) INTO verified_email FROM auth.users u WHERE u.id=auth.uid() AND u.email_confirmed_at IS NOT NULL;
  IF verified_email IS NULL THEN RAISE EXCEPTION 'Sign in with your verified invitation email'; END IF;
  SELECT i.* INTO invite FROM public.team_invitations i
  JOIN public.stores s ON s.id=i.store_id AND s.is_active
  WHERE i.token::text=p_token AND i.status='pending' AND i.expires_at>now()
    AND lower(trim(i.email))=verified_email
    AND i.role::text IN ('admin','customer_support','operations','developer_support')
  FOR UPDATE OF i;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invitation unavailable'; END IF;
  IF EXISTS(SELECT 1 FROM public.team_members m WHERE m.store_id=invite.store_id AND m.user_id=auth.uid()) THEN RAISE EXCEPTION 'You are already a member of this store'; END IF;
  INSERT INTO public.team_members(store_id,user_id,email,role,invited_by)
  VALUES(invite.store_id,auth.uid(),verified_email,invite.role,invite.invited_by);
  UPDATE public.team_invitations SET status='accepted' WHERE id=invite.id;
  RETURN jsonb_build_object('accepted',true);
END;
$$;
REVOKE ALL ON FUNCTION public.storvo_accept_team_invitation(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_accept_team_invitation(text) TO authenticated;

COMMIT;
