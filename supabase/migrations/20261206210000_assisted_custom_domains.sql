BEGIN;

-- New registry: only operator-approved records can resolve a hostname.
CREATE TABLE public.storvo_domain_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  domain text NOT NULL UNIQUE CHECK (
    length(domain) <= 253 AND
    domain ~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$' AND
    domain <> 'storvo.co' AND domain NOT LIKE '%.storvo.co' AND
    domain <> 'vercel.app' AND domain NOT LIKE '%.vercel.app' AND
    domain NOT LIKE '%.localhost' AND domain NOT LIKE '%.local'
  ),
  ownership_token uuid NOT NULL DEFAULT gen_random_uuid(),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','disconnected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  activated_at timestamptz,
  CHECK (status <> 'active' OR activated_at IS NOT NULL)
);
CREATE UNIQUE INDEX storvo_one_domain_per_store
  ON public.storvo_domain_requests(store_id) WHERE status IN ('pending','active');
ALTER TABLE public.storvo_domain_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.storvo_domain_requests FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.storvo_domain_requests TO authenticated;
GRANT ALL ON public.storvo_domain_requests TO service_role;
CREATE POLICY storvo_domain_owner_read ON public.storvo_domain_requests FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.stores s WHERE s.id=store_id AND s.user_id=auth.uid()));

-- Retire client writes to the legacy registry; it is not used for routing.
REVOKE INSERT,UPDATE,DELETE ON public.custom_domains FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.storvo_request_domain(p_store_id uuid,p_domain text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.stores s JOIN public.subscriptions b ON b.store_id=s.id
    WHERE s.id=p_store_id AND s.user_id=auth.uid() AND s.is_active
      AND b.plan='pro' AND b.is_active AND b.expires_at>now()
  ) THEN RAISE EXCEPTION 'An active Pro subscription and store ownership are required'; END IF;
  INSERT INTO public.storvo_domain_requests(store_id,domain)
    VALUES(p_store_id,lower(trim(p_domain)));
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'This domain is reserved or your store already has a domain request';
END;
$$;
REVOKE ALL ON FUNCTION public.storvo_request_domain(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_request_domain(uuid,text) TO authenticated;

CREATE FUNCTION public.storvo_disconnect_domain(p_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  UPDATE public.storvo_domain_requests d SET status='disconnected'
    WHERE d.id=p_id AND EXISTS (
      SELECT 1 FROM public.stores s WHERE s.id=d.store_id AND s.user_id=auth.uid()
    );
  IF NOT FOUND THEN RAISE EXCEPTION 'Domain unavailable'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.storvo_disconnect_domain(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_disconnect_domain(uuid) TO authenticated;

CREATE FUNCTION public.storvo_resolve_domain(p_domain text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT s.slug FROM public.storvo_domain_requests d
    JOIN public.stores s ON s.id=d.store_id
    JOIN public.subscriptions b ON b.store_id=s.id
    WHERE d.domain=lower(p_domain) AND d.status='active' AND d.activated_at IS NOT NULL
      AND s.is_active AND b.plan='pro' AND b.is_active AND b.expires_at>now()
    LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.storvo_resolve_domain(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.storvo_resolve_domain(text) TO anon,authenticated;
COMMIT;
