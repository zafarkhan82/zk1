-- Go4Pro 0040: Funde aus dem Test „Ben“: Fahrgemeinschaften regeln bei Kindern die Eltern, keine doppelten Video-Links.

create or replace function join_ride(p_ride uuid, p_player uuid, p_join boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  r rides;
begin
  select * into r from rides where id = p_ride and cancelled_at is null;
  if not found then raise exception 'Fahrt nicht gefunden.'; end if;
  if not is_player_owner(p_player) and r.driver_user_id <> auth.uid() then raise exception 'Keine Berechtigung.'; end if;
  if exists (select 1 from players where id = p_player and own_user_id = auth.uid() and guardian_user_id is not null) then
    raise exception 'Fahrgemeinschaften regeln deine Eltern.';
  end if;
  if p_join then
    if (select count(*) from ride_passengers where ride_id = p_ride) >= r.seats then raise exception 'Leider sind alle Plätze belegt.'; end if;
    insert into ride_passengers (ride_id, player_id, added_by) values (p_ride, p_player, auth.uid()) on conflict do nothing;
  else
    delete from ride_passengers where ride_id = p_ride and player_id = p_player;
  end if;
end $$;

create or replace function add_video(p_player uuid, p_url text, p_title text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  pl players;
  vid uuid;
  ok boolean;
begin
  select * into pl from players where id = p_player;
  if not found or not is_player_owner(p_player) then raise exception 'Keine Berechtigung.'; end if;
  if trim(p_url) !~ '^https://(www\.|m\.)?(youtube\.com|youtu\.be|vimeo\.com|instagram\.com|tiktok\.com)/' then
    raise exception 'Bitte einen Link von YouTube, Vimeo, Instagram oder TikTok einfügen.';
  end if;
  if exists (select 1 from player_videos where player_id = p_player and url = trim(p_url) and removed_at is null) then
    raise exception 'Dieses Video hast du schon gespeichert.';
  end if;
  if (select count(*) from player_videos where player_id = p_player and removed_at is null) >= 12 then raise exception 'Höchstens 12 Videos.'; end if;
  ok := pl.guardian_user_id is null or pl.guardian_user_id = auth.uid();
  insert into player_videos (player_id, url, title, added_by, approved_at, approved_by)
  values (p_player, trim(p_url), trim(p_title), auth.uid(), case when ok then now() end, case when ok then auth.uid() end) returning id into vid;
  return jsonb_build_object('id', vid, 'needs_parent', not ok);
end $$;

-- Eigene, noch wartende Videos darf auch das Kind wieder entfernen (remove_video prüft is_player_owner)
create or replace function player_videos_for(p_player uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'url', v.url, 'title', v.title, 'approved', v.approved_at is not null, 'at', v.created_at,
           'can_approve', (select p.guardian_user_id = auth.uid() or (p.guardian_user_id is null and p.own_user_id = auth.uid()) from players p where p.id = v.player_id),
           'can_remove', is_player_owner(v.player_id) and (v.approved_at is null or (select p.guardian_user_id is null or p.guardian_user_id = auth.uid() from players p where p.id = v.player_id)))
           order by v.created_at desc), '[]'::jsonb)
    from player_videos v
   where v.player_id = p_player and v.removed_at is null
     and (is_player_owner(p_player) or (is_trainer_of(p_player) and v.approved_at is not null));
$$;
