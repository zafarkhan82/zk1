-- Go4Pro 0035: Tempo. rating_inbox berechnet Teilnehmer und Rollen in einem Durchgang (statt je Person mehrfach).
-- Gleiche Regeln wie rater_role_for: Trainer*in bewertet eigene Teams (nicht das eigene Kind), bei Spiel/Turnier auch die Gegner;
-- Spieler*in bewertet Mitspieler*innen (keine Geschwister, nicht sich selbst), bei Spiel/Turnier auch Gegner;
-- Kinder mit eigenem Zugang bewerten nur selbst. Gegner ohne Zustimmung: nur Anfangsbuchstabe, kein Bild.

create index if not exists ratings_rater_enc on ratings (encounter_id, coalesce(rater_player_id, rater_user_id), rated_player_id);
create index if not exists team_members_team_active on team_members (team_id) where status = 'approved' and to_date is null;
create index if not exists encounters_team_date on encounters (team_id, occurred_on);
create index if not exists encounters_opp_date on encounters (opponent_team_id, occurred_on) where opponent_team_id is not null;

create or replace function rating_inbox(p_player uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  tids uuid[];
  staff_teams uuid[];
  me players;
  rater uuid := coalesce(p_player, auth.uid());
  res jsonb;
begin
  if p_player is not null then
    if not is_player_owner(p_player) then raise exception 'Nur für eigene Spieler*innen.'; end if;
    select * into me from players where id = p_player;
    -- Kinder mit eigenem Zugang bewerten selbst
    if me.own_user_id is not null and me.own_user_id <> auth.uid() then return '[]'::jsonb; end if;
    tids := array(select team_id from team_members where player_id = p_player and status = 'approved' and to_date is null);
  else
    staff_teams := array(select team_id from team_staff where user_id = auth.uid() and status = 'approved' and to_date is null
                         union select t.id from teams t where t.active and is_club_admin(t.club_id));
    tids := staff_teams;
  end if;
  perform ensure_match_encounters(t) from unnest(tids) t;

  with enc as (
    select e.* from encounters e
     where (e.team_id = any (tids) or e.opponent_team_id = any (tids))
       and e.occurred_on >= go_today() - 7 and e.occurred_on <= go_today()
  ),
  part as (
    select e.id as enc_id, m.team_id, m.jersey_number as jersey, p.id as player_id, p.nickname, p.avatar,
           p.public_consent_at is not null as consent, p.guardian_user_id, p.own_user_id
      from enc e
      join team_members m on m.team_id in (e.team_id, e.opponent_team_id) and m.status = 'approved' and m.to_date is null
      join players p on p.id = m.player_id and p.anonymized_at is null
  ),
  my_team as (select enc_id, team_id from part where p_player is not null and player_id = p_player),
  tg as (
    select pa.*, e.kind,
      case
        when p_player is null then
          case when pa.guardian_user_id = auth.uid() or pa.own_user_id = auth.uid() then null
               when pa.team_id = any (staff_teams) then 'trainer'
               when e.kind in ('spiel', 'turnier') and e.opponent_team_id is not null
                    and (case when pa.team_id = e.team_id then e.opponent_team_id else e.team_id end) = any (staff_teams) then 'gegner'
          end
        else
          case when pa.player_id = p_player then null
               when me.guardian_user_id is not null and pa.guardian_user_id = me.guardian_user_id then null
               when mt.team_id is null then null
               when mt.team_id = pa.team_id then 'mitspieler'
               when e.kind in ('spiel', 'turnier') then 'gegner'
          end
      end as role
      from part pa join enc e on e.id = pa.enc_id left join my_team mt on mt.enc_id = pa.enc_id
  ),
  done as (
    select r.encounter_id, r.rated_player_id from ratings r
     where r.encounter_id in (select id from enc) and coalesce(r.rater_player_id, r.rater_user_id) = rater
       and (p_player is not null or r.rater_player_id is null)
  )
  select coalesce(jsonb_agg(x order by x ->> 'date' desc, x ->> 'created' desc), '[]'::jsonb) into res from (
    select jsonb_build_object(
      'id', e.id, 'kind', e.kind, 'title', e.title, 'date', e.occurred_on, 'created', e.created_at,
      'team', (select c.name || ' ' || t.name from teams t join clubs c on c.id = t.club_id where t.id = e.team_id),
      'opponent', (select c.name || ' ' || t.name from teams t join clubs c on c.id = t.club_id where t.id = e.opponent_team_id),
      'open_until', e.occurred_on + 7,
      'targets', (select coalesce(jsonb_agg(jsonb_build_object(
                     'player_id', tg.player_id,
                     'nickname', case when tg.role = 'gegner' and not tg.consent then left(tg.nickname, 1) || '.' else tg.nickname end,
                     'avatar', case when tg.role = 'gegner' and not tg.consent then null else tg.avatar end,
                     'jersey', tg.jersey, 'role', tg.role, 'categories', to_jsonb(rating_categories(tg.role)),
                     'done', exists (select 1 from done d where d.encounter_id = e.id and d.rated_player_id = tg.player_id))
                   order by (tg.role = 'gegner'), tg.jersey nulls last, tg.nickname), '[]'::jsonb)
                    from tg where tg.enc_id = e.id and tg.role is not null)) as x
      from enc e) q;
  return res;
end $$;
revoke execute on function rating_inbox(uuid) from public, anon;
grant execute on function rating_inbox(uuid) to authenticated;
