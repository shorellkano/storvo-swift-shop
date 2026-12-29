create index if not exists store_views_store_id_created_at_idx
  on public.store_views (store_id, created_at);

create or replace function public.storvo_merchant_traffic_sources(p_store_id uuid, p_since timestamptz)
returns table (source text, visits bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  with visits_in_range as (
    select lower(btrim(coalesce(v.source, ''))) as raw_source
    from public.store_views v
    where v.store_id = p_store_id
      and v.created_at >= greatest(p_since, now() - interval '31 days')
      and exists (
        select 1 from public.stores s where s.id = p_store_id and s.user_id = auth.uid()
      )
  ), classified as (
    select case
      when raw_source in ('', 'direct', 'unknown') then 'Direct / Unknown'
      when raw_source in ('instagram', 'ig', 'insta') or raw_source ~ '^https?://([a-z0-9-]+\.)*instagram\.com([/:?#]|$)' then 'Instagram'
      when raw_source in ('whatsapp', 'wa') or raw_source ~ '^https?://([a-z0-9-]+\.)*(whatsapp\.com|wa\.me)([/:?#]|$)' then 'WhatsApp'
      when raw_source in ('facebook', 'fb') or raw_source ~ '^https?://([a-z0-9-]+\.)*facebook\.com([/:?#]|$)' then 'Facebook'
      when raw_source in ('tiktok', 'tt') or raw_source ~ '^https?://([a-z0-9-]+\.)*tiktok\.com([/:?#]|$)' then 'TikTok'
      when raw_source in ('email', 'newsletter', 'e-mail') then 'Email'
      when raw_source in ('google', 'google ads') or raw_source ~ '^https?://([a-z0-9-]+\.)*google\.com([/:?#]|$)' then 'Google'
      when raw_source in ('twitter', 'x', 'twitter / x', 'x (twitter)') or raw_source ~ '^https?://([a-z0-9-]+\.)*(x\.com|twitter\.com|t\.co)([/:?#]|$)' then 'X'
      when raw_source = 'youtube' then 'YouTube'
      when raw_source = 'telegram' then 'Telegram'
      when raw_source = 'pinterest' then 'Pinterest'
      when raw_source = 'snapchat' then 'Snapchat'
      else 'Other'
    end as channel
    from visits_in_range
  )
  select channel, count(*) from classified group by channel order by count(*) desc, channel;
$$;

revoke all on function public.storvo_merchant_traffic_sources(uuid, timestamptz) from public, anon;
grant execute on function public.storvo_merchant_traffic_sources(uuid, timestamptz) to authenticated;
