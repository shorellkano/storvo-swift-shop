BEGIN;
SET LOCAL lock_timeout='5s';

CREATE OR REPLACE FUNCTION public.storvo_accept_team_invitation(p_token text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE invite public.team_invitations%ROWTYPE; verified_email text; owner_id uuid; affected integer;
BEGIN
  IF auth.uid() IS NULL OR p_token IS NULL OR length(p_token) NOT BETWEEN 16 AND 256 THEN RAISE EXCEPTION 'Invitation unavailable'; END IF;
  SELECT lower(trim(u.email)) INTO verified_email FROM auth.users u WHERE u.id=auth.uid() AND u.email_confirmed_at IS NOT NULL;
  IF verified_email IS NULL THEN RAISE EXCEPTION 'Sign in with your verified invitation email'; END IF;
  SELECT i.* INTO invite FROM public.team_invitations i
  WHERE i.token::text=p_token AND i.status='pending' AND i.expires_at>now()
    AND lower(trim(i.email))=verified_email AND i.role::text IN ('admin','customer_support','operations','developer_support')
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invitation unavailable'; END IF;
  -- Serialize acceptances for the same store and verify current ownership.
  SELECT s.user_id INTO owner_id FROM public.stores s WHERE s.id=invite.store_id AND s.is_active FOR UPDATE;
  IF NOT FOUND OR owner_id IS DISTINCT FROM invite.invited_by OR owner_id=auth.uid() THEN RAISE EXCEPTION 'Invitation unavailable'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.subscriptions s WHERE s.store_id=invite.store_id AND s.plan::text='pro' AND s.is_active AND (s.expires_at IS NULL OR s.expires_at>now())) THEN RAISE EXCEPTION 'Store must have an active Pro subscription'; END IF;
  IF EXISTS(SELECT 1 FROM public.team_members m WHERE m.store_id=invite.store_id AND m.user_id=auth.uid() AND m.status='active') THEN RAISE EXCEPTION 'You are already a member of this store'; END IF;
  IF (SELECT count(*) FROM public.team_members m WHERE m.store_id=invite.store_id AND m.status='active')>=5 THEN RAISE EXCEPTION 'Team member limit reached'; END IF;
  -- A former member only regains access with a new valid, owner-issued invite.
  UPDATE public.team_members SET status='active',role=invite.role,email=verified_email,invited_by=invite.invited_by
  WHERE store_id=invite.store_id AND user_id=auth.uid() AND status='removed';
  GET DIAGNOSTICS affected=ROW_COUNT;
  IF affected=0 THEN
    INSERT INTO public.team_members(store_id,user_id,email,role,invited_by,status)
    VALUES(invite.store_id,auth.uid(),verified_email,invite.role,invite.invited_by,'active');
  ELSIF affected<>1 THEN RAISE EXCEPTION 'Membership unavailable'; END IF;
  UPDATE public.team_invitations SET status='accepted' WHERE id=invite.id;
  RETURN jsonb_build_object('accepted',true,'store_id',invite.store_id);
END;
$$;
REVOKE ALL ON FUNCTION public.storvo_accept_team_invitation(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_accept_team_invitation(text) TO authenticated;

-- Cancel old pending invitations when the owner revokes a member, so access
-- cannot be restored using an earlier outstanding invitation.
CREATE OR REPLACE FUNCTION public.storvo_cancel_invites_on_removal()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF OLD.status='active' AND NEW.status='removed' THEN
    UPDATE public.team_invitations SET status='cancelled' WHERE store_id=OLD.store_id AND lower(trim(email))=lower(trim(OLD.email)) AND status='pending';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.storvo_cancel_invites_on_removal() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS storvo_cancel_invites_on_removal ON public.team_members;
CREATE TRIGGER storvo_cancel_invites_on_removal AFTER UPDATE OF status ON public.team_members FOR EACH ROW EXECUTE FUNCTION public.storvo_cancel_invites_on_removal();
COMMIT;
