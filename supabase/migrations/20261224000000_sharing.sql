-- 1件の共有（F-70〜F-73）
-- 公開中の記録には、記録の id とは別の推測できない share_id を付ける。
-- anon はこれまでどおり表を読めない。公開中の1件だけを返す関数を通す。

alter table public.drinks drop constraint if exists drinks_private_until_sharing;
alter table public.drinks add column if not exists share_id uuid unique;
alter table public.drinks drop constraint if exists drinks_share_matches_visibility;
alter table public.drinks add constraint drinks_share_matches_visibility
  check ((visibility = 'unlisted') = (share_id is not null));

create or replace function public.drinks_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.drank_at > now() + interval '1 day' then
    raise exception 'drank_at is too far in the future';
  end if;
  new.name := btrim(new.name);
  new.name_key := lower(regexp_replace(normalize(new.name, NFKC), '\s+', '', 'g'));

  -- 共有の番号は必ずここで決め、利用者が送ってきた値は使わない
  if tg_op = 'INSERT' then
    -- 新しい記録（削除の取り消しを含む）は、いつも非公開から始める
    new.visibility := 'private';
    new.share_id := null;
  elsif new.visibility = 'private' then
    new.share_id := null;
  elsif old.visibility = 'private' then
    -- 公開し直したときは別の番号になり、前のリンクは使えないまま
    new.share_id := gen_random_uuid();
  else
    new.share_id := old.share_id;
  end if;

  if tg_op = 'UPDATE' then
    new.updated_at := now();
    new.entry_seconds := old.entry_seconds;
  end if;
  return new;
end;
$$;

-- 公開中の1件を返す。だれの記録か・記録の id・飲んだ時刻は返さない
create or replace function public.shared_drink(p_share_id uuid)
returns table (
  genre text, kind text, sub_kind text, name text, rating smallint, memo text,
  flavors text[], origin text, maker text, place text, abv numeric, drank_on date
)
language sql
stable
security definer
set search_path = ''
as $$
  select d.genre, d.kind, d.sub_kind, d.name, d.rating, d.memo,
         d.flavors, d.origin, d.maker,
         case when d.hide_place then null else d.place end,
         d.abv, (d.drank_at at time zone 'Asia/Tokyo')::date
  from public.drinks d
  where d.share_id = p_share_id and d.visibility = 'unlisted';
$$;

revoke all on function public.shared_drink(uuid) from public;
grant execute on function public.shared_drink(uuid) to anon, authenticated;

-- アプリで使わない権限を外す（TRUNCATE は行レベルセキュリティの対象外のため）
revoke truncate, references, trigger on public.drinks, public.flavor_words from authenticated;
