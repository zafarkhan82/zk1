-- Go4Pro 0039: Funde aus den Kinder-Tests.
--   Unter-12-Schutz auf dem Server, Melden mit Grund, Zurückziehen (10 Min.), Spieler*in des Spiels ohne Stimmenzahlen,
--   Team-Ziel: wer fehlt + Anstupsen, Beiträge melden nur Erwachsene, mehr Lob/Tipps.

insert into feedback_phrases (code, kind, category, text, text_kid, sort) values
  ('lob_ruhe', 'lob', 'spielverstaendnis', 'Ruhig und clever am Ball.', 'Du warst richtig cool am Ball! 😎', 9),
  ('lob_anfeuern', 'lob', 'teamgeist', 'Du hast alle mitgerissen.', 'Du hast alle angefeuert! 📣', 10),
  ('lob_tempo', 'lob', 'athletik', 'Richtig schnell heute!', 'Du warst blitzschnell! ⚡', 11),
  ('lob_mut', 'lob', 'einsatz', 'Mutig in jeden Zweikampf.', 'Du warst richtig mutig! 🦁', 12),
  ('lob_hilfe', 'lob', 'teamgeist', 'Du hast anderen geholfen.', 'Du hast anderen geholfen – stark! 💙', 13),
  ('lob_torwart', 'lob', 'technik', 'Starke Paraden!', 'Super gehalten! 🧤', 14),
  ('tipp_position', 'tipp', 'spielverstaendnis', 'Daran kannst du arbeiten: auf deiner Position bleiben.', 'Bleib mal öfter auf deiner Position! 📍', 9),
  ('tipp_schuss', 'tipp', 'technik', 'Daran kannst du arbeiten: öfter aufs Tor schießen.', 'Trau dich öfter zu schießen! 🥅', 10),
  ('tipp_zuhören', 'tipp', 'teamgeist', 'Daran kannst du arbeiten: auf Ansagen hören.', 'Hör gut zu, wenn jemand ruft! 👂', 11),
  ('tipp_abwehr', 'tipp', 'einsatz', 'Daran kannst du arbeiten: schneller nach hinten arbeiten.', 'Lauf nach Ballverlust schnell zurück! 🔙', 12)
on conflict (code) do nothing;

drop function if exists submit_rating(uuid, uuid, uuid, jsonb, text, text);
create or replace function submit_rating(p_encounter uuid, p_rated uuid, p_rater_player uuid, p_scores jsonb,
                                         p_praise text default null, p_tip text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  e encounters;
  role text;
  cats text[];
  c text;
  v int;
  sum_ int := 0;
  n int := 0;
  rid uuid;
  today_count int;
  pts int := 0;
  bonus int := 0;
  rater_team uuid;
begin
  if auth.uid() is null then raise exception 'Bitte anmelden.'; end if;
  select * into e from encounters where id = p_encounter;
  if not found then raise exception 'Begegnung nicht gefunden.'; end if;
  if e.occurred_on < go_today() - 7 or e.occurred_on > go_today() then
    raise exception 'Bewerten geht bis 7 Tage nach der Begegnung.';
  end if;
  role := rater_role_for(p_encounter, p_rated, p_rater_player);
  if role is null then raise exception 'Du kannst diese*n Spieler*in in dieser Begegnung nicht bewerten.'; end if;
  cats := rating_categories(role);
  foreach c in array cats loop
    if coalesce(p_scores ->> c, '') !~ '^[1-6]$' then raise exception 'Bitte alle Kategorien mit 1 bis 6 Sternen bewerten.'; end if;
    v := (p_scores ->> c)::int;
    if v is null or v < 1 or v > 6 then raise exception 'Bitte alle Kategorien mit 1 bis 6 Sternen bewerten.'; end if;
    sum_ := sum_ + v;
    n := n + 1;
  end loop;

  -- Unter 12: keine harten Bewertungen (in jedem Modus, auch über die Schnittstelle)
  if (select (extract(year from now())::int - birth_year) < 12 from players where id = p_rated) then
    if exists (select 1 from jsonb_each_text(p_scores) x where x.key = any (cats) and x.value ~ '^[1-6]$' and x.value::int < 3) then
      raise exception 'Unter 12 gibt es nur freundliche Bewertungen – bitte mindestens 3.';
    end if;
  end if;
  if p_praise is not null and not exists (select 1 from feedback_phrases where code = p_praise and kind = 'lob') then raise exception 'Unbekanntes Lob.'; end if;
  if p_tip is not null and not exists (select 1 from feedback_phrases where code = p_tip and kind = 'tipp') then raise exception 'Unbekannter Tipp.'; end if;
  insert into ratings (encounter_id, rated_player_id, rater_user_id, rater_player_id, rater_role,
                       technik, spielverstaendnis, athletik, einsatz, fairplay, teamgeist, avg_stars, praise_code, tip_code)
  values (p_encounter, p_rated, auth.uid(), p_rater_player, role,
          case when 'technik' = any (cats) then (p_scores ->> 'technik')::int end,
          case when 'spielverstaendnis' = any (cats) then (p_scores ->> 'spielverstaendnis')::int end,
          case when 'athletik' = any (cats) then (p_scores ->> 'athletik')::int end,
          case when 'einsatz' = any (cats) then (p_scores ->> 'einsatz')::int end,
          case when 'fairplay' = any (cats) then (p_scores ->> 'fairplay')::int end,
          case when 'teamgeist' = any (cats) then (p_scores ->> 'teamgeist')::int end,
          round(sum_::numeric / n, 2), p_praise, p_tip)
  returning id into rid;

  select count(*) into today_count from ratings
   where coalesce(rater_player_id, rater_user_id) = coalesce(p_rater_player, auth.uid()) and created_at > now() - interval '1 day';
  if today_count <= 10 then
    pts := 10;
    insert into points_ledger (player_id, user_id, amount, reason, ref_id)
    values (p_rater_player, case when p_rater_player is null then auth.uid() end, pts, 'Bewertung abgegeben', rid);
  end if;
  -- Team-Ziel: alle Spieler*innen des eigenen Teams haben in dieser Begegnung bewertet → +20 für alle, einmal
  if p_rater_player is not null then
    select team_id into rater_team from encounter_participants(p_encounter) where player_id = p_rater_player;
    if rater_team is not null and not exists (select 1 from team_goals where encounter_id = p_encounter and team_id = rater_team)
       and not exists (select 1 from encounter_participants(p_encounter) pa where pa.team_id = rater_team
                         and not exists (select 1 from ratings r where r.encounter_id = p_encounter and r.rater_player_id = pa.player_id))
       and (select count(*) from encounter_participants(p_encounter) pa where pa.team_id = rater_team) >= 3 then
      insert into team_goals (encounter_id, team_id) values (p_encounter, rater_team) on conflict do nothing;
      insert into points_ledger (player_id, amount, reason, ref_id)
      select pa.player_id, 20, 'Team-Ziel: alle haben bewertet', p_encounter from encounter_participants(p_encounter) pa where pa.team_id = rater_team;
      bonus := 20;
    end if;
  end if;
  return jsonb_build_object('id', rid, 'points', pts, 'team_bonus', bonus);
exception when unique_violation then
  raise exception 'Du hast diese*n Spieler*in in dieser Begegnung schon bewertet.';
end $$;

-- Zurückziehen (10 Minuten): die Bewertung wird ausgeblendet, Punkte werden zurückgebucht
create or replace function retract_rating(p_rating uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  r ratings;
begin
  select * into r from ratings where id = p_rating;
  if not found or r.rater_user_id <> auth.uid() then raise exception 'Nur eigene Bewertungen lassen sich zurückziehen.'; end if;
  if r.created_at < now() - interval '10 minutes' then raise exception 'Zurückziehen geht nur in den ersten 10 Minuten.'; end if;
  if r.hidden_at is not null then return; end if;
  update ratings set hidden_at = now(), hidden_by = auth.uid() where id = p_rating;
  if exists (select 1 from points_ledger where ref_id = p_rating and amount > 0) then
    insert into points_ledger (player_id, user_id, amount, reason, ref_id)
    values (r.rater_player_id, case when r.rater_player_id is null then r.rater_user_id end, -10, 'Bewertung zurückgezogen', p_rating);
  end if;
end $$;

create or replace function given_ratings(p_player uuid default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if p_player is not null and not is_player_owner(p_player) then raise exception 'Keine Berechtigung.'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
            'id', r.id, 'at', r.created_at, 'role', r.rater_role, 'avg', r.avg_stars,
            'rated', p.nickname, 'rated_avatar', p.avatar, 'encounter', e.title, 'kind', e.kind,
            'can_retract', r.rater_user_id = auth.uid() and r.created_at > now() - interval '10 minutes') order by r.created_at desc), '[]'::jsonb)
            from (select * from ratings where coalesce(rater_player_id, rater_user_id) = coalesce(p_player, auth.uid())
                   and (p_player is not null or rater_player_id is null) and hidden_at is null order by created_at desc limit 100) r
            join players p on p.id = r.rated_player_id join encounters e on e.id = r.encounter_id);
end $$;

-- Melden mit Grund (die bewertende Person erfährt nichts davon)
alter table ratings add column if not exists report_reason text check (report_reason is null or report_reason in ('gemein', 'ohne_grund', 'nicht_dabei', 'sonstiges'));
drop function if exists report_rating(uuid);
create or replace function report_rating(p_rating uuid, p_reason text default 'sonstiges') returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from ratings where id = p_rating and is_player_owner(rated_player_id)) then raise exception 'Keine Berechtigung.'; end if;
  update ratings set reported_at = coalesce(reported_at, now()), report_reason = coalesce(report_reason, p_reason) where id = p_rating;
end $$;

-- Spieler*in des Spiels: während der Abstimmung nur die Zahl der Stimmen, danach nur der/die Sieger*in – keine Einzelzahlen
create or replace function mvp_result(p_encounter uuid, p_team uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'votes', (select count(*) from mvp_votes where encounter_id = p_encounter and team_id = p_team),
    'revealed', e.occurred_on < go_today(),
    'winners', case when e.occurred_on < go_today() then (
       select coalesce(jsonb_agg(jsonb_build_object('player_id', p.id, 'nickname', p.nickname, 'avatar', p.avatar)), '[]'::jsonb)
         from (select candidate_player_id, count(*) n, rank() over (order by count(*) desc) rk from mvp_votes
                where encounter_id = p_encounter and team_id = p_team group by 1) x
         join players p on p.id = x.candidate_player_id where x.rk = 1 and x.n >= 2) else '[]'::jsonb end)
    from encounters e where e.id = p_encounter;
$$;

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
           p.public_consent_at is not null as consent, p.guardian_user_id, p.own_user_id,
           (extract(year from now())::int - p.birth_year) < 12 as kid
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
      'my_team', (select team_id from my_team mt where mt.enc_id = e.id),
      'team_total', (select count(*) from part pa where pa.enc_id = e.id and pa.team_id = (select team_id from my_team mt where mt.enc_id = e.id)),
      'team_rated', (select count(distinct r.rater_player_id) from ratings r join part pa on pa.player_id = r.rater_player_id and pa.enc_id = e.id
                      where r.encounter_id = e.id and pa.team_id = (select team_id from my_team mt where mt.enc_id = e.id)),
      'team_missing', (select coalesce(jsonb_agg(pa.nickname order by pa.jersey nulls last), '[]'::jsonb) from part pa
                        where pa.enc_id = e.id and pa.team_id = (select team_id from my_team mt where mt.enc_id = e.id)
                          and not exists (select 1 from ratings r where r.encounter_id = e.id and r.rater_player_id = pa.player_id)),
      'team_goal', exists (select 1 from team_goals g where g.encounter_id = e.id and g.team_id = (select team_id from my_team mt where mt.enc_id = e.id)),
      'targets', (select coalesce(jsonb_agg(jsonb_build_object(
                     'player_id', tg.player_id,
                     'nickname', case when tg.role = 'gegner' and not tg.consent then left(tg.nickname, 1) || '.' else tg.nickname end,
                     'avatar', case when tg.role = 'gegner' and not tg.consent then null else tg.avatar end,
                     'jersey', tg.jersey, 'role', tg.role, 'kid', tg.kid, 'categories', to_jsonb(rating_categories(tg.role)),
                     'done', exists (select 1 from done d where d.encounter_id = e.id and d.rated_player_id = tg.player_id))
                   order by (tg.role = 'gegner'), tg.jersey nulls last, tg.nickname), '[]'::jsonb)
                    from tg where tg.enc_id = e.id and tg.role is not null)) as x
      from enc e) q;
  return res;
end $$;

-- Anstupsen: einmal pro Begegnung und Person, nur Namen der Fehlenden bekommen eine Mitteilung (über die Edge Function notify)
create table if not exists nudges (
  encounter_id uuid not null references encounters (id),
  user_id uuid not null references profiles (id),
  created_at timestamptz not null default now(),
  primary key (encounter_id, user_id)
);
alter table nudges enable row level security;
create or replace function nudge_team(p_encounter uuid, p_player uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  my_team uuid;
begin
  if not is_player_owner(p_player) then raise exception 'Keine Berechtigung.'; end if;
  select team_id into my_team from encounter_participants(p_encounter) where player_id = p_player;
  if my_team is null then raise exception 'Nicht dabei gewesen.'; end if;
  insert into nudges (encounter_id, user_id) values (p_encounter, auth.uid()) on conflict do nothing;
  if not found then raise exception 'Du hast dein Team für diese Begegnung schon angestupst.'; end if;
  return jsonb_build_object('ok', true, 'team', my_team);
end $$;

-- Beiträge: „überwiesen“ melden nur Eltern bzw. Spieler*innen ohne Elternkonto
create or replace function mark_fee_paid(p_due uuid, p_paid boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  d record;
begin
  select fd.*, f.team_id, f.title, f.amount_cents into d from fee_dues fd join team_fees f on f.id = fd.fee_id where fd.id = p_due;
  if not found then raise exception 'Beitrag nicht gefunden.'; end if;
  if is_team_staff(d.team_id) then
    if p_paid and d.paid_at is null then
      update fee_dues set paid_at = now(), marked_by = auth.uid() where id = p_due;
      insert into team_cash (team_id, kind, title, amount_cents, fee_due_id, created_by)
      values (d.team_id, 'einnahme', d.title || ' – ' || (select nickname from players where id = d.player_id), d.amount_cents, p_due, auth.uid());
    elsif not p_paid and d.paid_at is not null then
      update fee_dues set paid_at = null, marked_by = auth.uid() where id = p_due;
      update team_cash set cancelled_at = now() where fee_due_id = p_due and cancelled_at is null;
    end if;
  elsif exists (select 1 from players where id = d.player_id and (guardian_user_id = auth.uid() or (guardian_user_id is null and own_user_id = auth.uid()))) then
    update fee_dues set parent_says_paid_at = case when p_paid then now() end where id = p_due;
  else
    raise exception 'Beiträge melden die Eltern.';
  end if;
end $$;

revoke truncate, trigger, references on nudges from anon, authenticated;
revoke execute on function submit_rating(uuid, uuid, uuid, jsonb, text, text), retract_rating(uuid), given_ratings(uuid), report_rating(uuid, text),
  mvp_result(uuid, uuid), rating_inbox(uuid), nudge_team(uuid, uuid), mark_fee_paid(uuid, boolean) from public, anon;
grant execute on function submit_rating(uuid, uuid, uuid, jsonb, text, text), retract_rating(uuid), given_ratings(uuid), report_rating(uuid, text),
  mvp_result(uuid, uuid), rating_inbox(uuid), nudge_team(uuid, uuid), mark_fee_paid(uuid, boolean) to authenticated;
