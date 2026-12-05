-- Go4Pro 0037: Spieler-Wünsche.
--   Freundliches Feedback (Lob + Tipp aus festen Sätzen, Kindgerecht unter 12), Spieler des Spiels, Team-Ziel mit Bonus,
--   Abzeichen (Spieler des Spiels, Fairste*r der Woche, Bewertungs-Serie), Vergleich mit Teamkolleg*innen,
--   freischaltbare Kartendesigns, Aufstiegs-Erkennung für Mitteilungen, Highlight-Videos (nur Links, Eltern-Freigabe).

-- ───────────── Freundliches Feedback ─────────────
create table if not exists feedback_phrases (
  code text primary key,
  kind text not null check (kind in ('lob', 'tipp')),
  category text,
  text text not null,        -- ab 12
  text_kid text not null,    -- unter 12: besonders freundlich
  sort int not null default 0
);
alter table feedback_phrases enable row level security;
insert into feedback_phrases (code, kind, category, text, text_kid, sort) values
  ('lob_pass', 'lob', 'technik', 'Deine Pässe kamen super an.', 'Deine Pässe waren klasse! ⚽', 1),
  ('lob_kampf', 'lob', 'einsatz', 'Du hast nie aufgegeben.', 'Du hast toll gekämpft! 💪', 2),
  ('lob_team', 'lob', 'teamgeist', 'Du hast das Team angefeuert.', 'Du warst ein super Teamplayer! 🤝', 3),
  ('lob_fair', 'lob', 'fairplay', 'Total fair gespielt.', 'Du warst richtig fair! 🌟', 4),
  ('lob_dribbling', 'lob', 'technik', 'Starke Dribblings!', 'Deine Tricks waren cool! ✨', 5),
  ('lob_ueberblick', 'lob', 'spielverstaendnis', 'Gute Übersicht auf dem Platz.', 'Du hast gut geschaut, wo die anderen sind! 👀', 6),
  ('lob_tor', 'lob', 'technik', 'Klasse Abschluss!', 'Super geschossen! 🥅', 7),
  ('lob_abwehr', 'lob', 'einsatz', 'Starke Zweikämpfe in der Abwehr.', 'Du hast toll verteidigt! 🛡️', 8),
  ('tipp_schwach', 'tipp', 'technik', 'Daran kannst du arbeiten: den schwächeren Fuß öfter nutzen.', 'Probier mal öfter deinen anderen Fuß! 🦶', 1),
  ('tipp_kopf', 'tipp', 'spielverstaendnis', 'Daran kannst du arbeiten: vor der Ballannahme umschauen.', 'Schau dich mal um, bevor der Ball kommt! 👀', 2),
  ('tipp_laufen', 'tipp', 'einsatz', 'Daran kannst du arbeiten: dich öfter freilaufen.', 'Lauf dich öfter frei, dann bekommst du mehr Bälle! 🏃', 3),
  ('tipp_abspiel', 'tipp', 'teamgeist', 'Daran kannst du arbeiten: früher abspielen.', 'Spiel ruhig früher ab – deine Mitspieler freuen sich! 🤝', 4),
  ('tipp_ruhig', 'tipp', 'fairplay', 'Daran kannst du arbeiten: ruhig bleiben, auch wenn es mal nicht läuft.', 'Bleib cool, auch wenn mal was schiefgeht! 😎', 5),
  ('tipp_ballannahme', 'tipp', 'technik', 'Daran kannst du arbeiten: die Ballannahme.', 'Übe mal die Ballannahme – das macht Spaß! ⚽', 6),
  ('tipp_tempo', 'tipp', 'athletik', 'Daran kannst du arbeiten: Antritt und Tempo.', 'Mach mal ein paar Sprints im Training! ⚡', 7),
  ('tipp_rufen', 'tipp', 'teamgeist', 'Daran kannst du arbeiten: mehr reden und rufen.', 'Ruf deinen Mitspielern zu – das hilft allen! 📣', 8)
on conflict (code) do update set text = excluded.text, text_kid = excluded.text_kid, kind = excluded.kind, category = excluded.category, sort = excluded.sort;

alter table ratings add column if not exists praise_code text references feedback_phrases (code);
alter table ratings add column if not exists tip_code text references feedback_phrases (code);

create or replace function feedback_options(p_rated uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('kid', (extract(year from now())::int - p.birth_year) < 12,
    'lob', (select jsonb_agg(jsonb_build_object('code', code, 'text', case when (extract(year from now())::int - p.birth_year) < 12 then text_kid else text end) order by sort) from feedback_phrases where kind = 'lob'),
    'tipp', (select jsonb_agg(jsonb_build_object('code', code, 'text', case when (extract(year from now())::int - p.birth_year) < 12 then text_kid else text end) order by sort) from feedback_phrases where kind = 'tipp'))
    from players p where p.id = p_rated;
$$;

-- Team-Ziel je Begegnung und Team
create table if not exists team_goals (
  encounter_id uuid not null references encounters (id),
  team_id uuid not null references teams (id),
  reached_at timestamptz not null default now(),
  primary key (encounter_id, team_id)
);
alter table team_goals enable row level security;

drop function if exists submit_rating(uuid, uuid, uuid, jsonb);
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

-- Erhaltene Bewertungen: mit Lob/Tipp in passender Sprache und Altersflag
create or replace function rating_feedback(p_player uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when is_player_owner(p_player) or is_trainer_of(p_player) or is_platform_admin() then
    coalesce(jsonb_object_agg(r.id, jsonb_build_object(
      'praise', (select case when (extract(year from now())::int - p.birth_year) < 12 then text_kid else text end from feedback_phrases where code = r.praise_code),
      'tip', (select case when (extract(year from now())::int - p.birth_year) < 12 then text_kid else text end from feedback_phrases where code = r.tip_code))), '{}'::jsonb) end
    from ratings r join players p on p.id = r.rated_player_id
   where r.rated_player_id = p_player and r.hidden_at is null and (r.praise_code is not null or r.tip_code is not null)
     and r.created_at > now() - interval '180 days';
$$;

-- ───────────── Spieler des Spiels ─────────────
create table if not exists mvp_votes (
  encounter_id uuid not null references encounters (id),
  team_id uuid not null references teams (id),
  voter_key uuid not null,                 -- Spieler*in oder Trainer-Konto
  voter_user_id uuid not null references profiles (id),
  candidate_player_id uuid not null references players (id),
  created_at timestamptz not null default now(),
  primary key (encounter_id, voter_key)
);
alter table mvp_votes enable row level security;

create or replace function vote_mvp(p_encounter uuid, p_voter_player uuid, p_candidate uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  e encounters;
  cand_team uuid;
  voter_team uuid;
  vp players;
begin
  select * into e from encounters where id = p_encounter;
  if not found or e.occurred_on < go_today() - 7 or e.occurred_on > go_today() then raise exception 'Abstimmen geht bis 7 Tage nach der Begegnung.'; end if;
  select team_id into cand_team from encounter_participants(p_encounter) where player_id = p_candidate;
  if cand_team is null then raise exception 'Nicht dabei gewesen.'; end if;
  if p_voter_player is null then
    if not is_team_staff(cand_team) then raise exception 'Trainer*innen wählen im eigenen Team.'; end if;
  else
    select * into vp from players where id = p_voter_player;
    if not is_player_owner(p_voter_player) or (vp.own_user_id is not null and vp.own_user_id <> auth.uid()) then raise exception 'Keine Berechtigung.'; end if;
    if p_voter_player = p_candidate then raise exception 'Nicht für dich selbst 😉'; end if;
    select team_id into voter_team from encounter_participants(p_encounter) where player_id = p_voter_player;
    if voter_team is distinct from cand_team then raise exception 'Du wählst jemanden aus deinem Team.'; end if;
  end if;
  insert into mvp_votes (encounter_id, team_id, voter_key, voter_user_id, candidate_player_id)
  values (p_encounter, cand_team, coalesce(p_voter_player, auth.uid()), auth.uid(), p_candidate)
  on conflict (encounter_id, voter_key) do update set candidate_player_id = excluded.candidate_player_id, created_at = now();
  return mvp_result(p_encounter, cand_team);
end $$;

create or replace function mvp_result(p_encounter uuid, p_team uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('votes', (select count(*) from mvp_votes where encounter_id = p_encounter and team_id = p_team),
    'leaders', (select coalesce(jsonb_agg(jsonb_build_object('player_id', x.candidate_player_id, 'nickname', p.nickname, 'avatar', p.avatar, 'votes', x.n) order by x.n desc, p.nickname), '[]'::jsonb)
                  from (select candidate_player_id, count(*) n from mvp_votes where encounter_id = p_encounter and team_id = p_team group by 1 order by 2 desc limit 3) x
                  join players p on p.id = x.candidate_player_id));
$$;

-- Meine Stimme je Begegnung (für die Bewerten-Seite)
create or replace function my_mvp_votes(p_voter_player uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(v.encounter_id, jsonb_build_object('candidate', v.candidate_player_id, 'result', mvp_result(v.encounter_id, v.team_id))), '{}'::jsonb)
    from mvp_votes v
   where v.voter_key = coalesce(p_voter_player, auth.uid()) and (p_voter_player is null or is_player_owner(p_voter_player))
     and v.created_at > now() - interval '8 days';
$$;

-- ───────────── Abzeichen ─────────────
create or replace function player_badges(p_player uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  tids uuid[];
  mvp int;
  last_mvp text;
  fair boolean := false;
  streak int := 0;
  enc record;
begin
  if not (is_player_owner(p_player) or is_trainer_of(p_player) or is_platform_admin()) then raise exception 'Keine Berechtigung.'; end if;
  tids := array(select team_id from team_members where player_id = p_player and status = 'approved' and to_date is null);
  -- Spieler des Spiels: meiste Stimmen (mind. 2) einer Begegnung
  select count(*), max(e.title) into mvp, last_mvp from (
    select v.encounter_id, v.team_id, v.candidate_player_id, count(*) n,
           rank() over (partition by v.encounter_id, v.team_id order by count(*) desc) rk
      from mvp_votes v group by 1, 2, 3) x join encounters e on e.id = x.encounter_id
   where x.candidate_player_id = p_player and x.rk = 1 and x.n >= 2;
  -- Fairste*r der Woche: bester Fair-Play-Schnitt im Team (letzte 7 Tage, mind. 2 Fair-Play-Bewertungen)
  select coalesce(bool_or(top.player_id = p_player), false) into fair from (
    select distinct on (m.team_id) m.team_id, r.rated_player_id as player_id, avg(r.fairplay) a
      from ratings r join team_members m on m.player_id = r.rated_player_id and m.team_id = any (tids) and m.status = 'approved' and m.to_date is null
     where r.fairplay is not null and r.hidden_at is null and r.created_at > now() - interval '7 days'
     group by m.team_id, r.rated_player_id having count(*) >= 2
     order by m.team_id, avg(r.fairplay) desc) top;
  -- Bewertungs-Serie: aufeinanderfolgende Begegnungen (neueste zuerst), in denen bewertet wurde
  for enc in select e.id from encounters e where e.team_id = any (tids) and e.occurred_on <= go_today() and e.occurred_on > go_today() - 60
              order by e.occurred_on desc, e.created_at desc loop
    if exists (select 1 from ratings r where r.encounter_id = enc.id and r.rater_player_id = p_player) then
      streak := streak + 1;
    elsif streak > 0 or enc.id <> (select e2.id from encounters e2 where e2.team_id = any (tids) and e2.occurred_on <= go_today()
                                     order by e2.occurred_on desc, e2.created_at desc limit 1) then
      exit;  -- die heutige, noch offene Begegnung unterbricht die Serie nicht
    end if;
  end loop;
  return jsonb_build_object('mvp', mvp, 'last_mvp', last_mvp, 'fair_week', fair, 'streak', streak);
end $$;

-- ───────────── Vergleich mit Teamkolleg*innen ─────────────
create or replace function compare_players(p_me uuid, p_other uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  a jsonb;
  b jsonb;
begin
  if not is_player_owner(p_me) then raise exception 'Keine Berechtigung.'; end if;
  if not exists (select 1 from team_members m1 join team_members m2 on m2.team_id = m1.team_id
                  where m1.player_id = p_me and m2.player_id = p_other and m1.status = 'approved' and m2.status = 'approved'
                    and m1.to_date is null and m2.to_date is null) then
    raise exception 'Vergleichen geht mit Teamkolleg*innen.';
  end if;
  a := rating_breakdown(p_me);
  b := rating_breakdown(p_other);
  return jsonb_build_object(
    'me', jsonb_build_object('nickname', (select nickname from players where id = p_me), 'avatar', (select avatar from players where id = p_me),
                             'overall', a -> 'overall', 'tier', a -> 'tier', 'attributes', a -> 'attributes',
                             'stars', (select round(avg(avg_stars), 1) from ratings where rated_player_id = p_me and hidden_at is null and created_at > now() - interval '30 days')),
    'other', jsonb_build_object('nickname', (select nickname from players where id = p_other), 'avatar', (select avatar from players where id = p_other),
                             'overall', b -> 'overall', 'tier', b -> 'tier', 'attributes', b -> 'attributes',
                             'stars', (select round(avg(avg_stars), 1) from ratings where rated_player_id = p_other and hidden_at is null and created_at > now() - interval '30 days')));
end $$;

-- ───────────── Eigener Look: Kartendesigns ─────────────
alter table players add column if not exists card_style text not null default 'classic'
  check (card_style in ('classic', 'neon', 'retro', 'flamme', 'galaxie'));
create or replace function card_styles(p_player uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when is_player_owner(p_player) then jsonb_build_object(
    'current', (select card_style from players where id = p_player),
    'earned', (select coalesce(sum(amount) filter (where amount > 0), 0) from points_ledger where player_id = p_player),
    'styles', jsonb_build_array(
      jsonb_build_object('id', 'classic', 'label', 'Klassik', 'min', 0),
      jsonb_build_object('id', 'neon', 'label', 'Neon', 'min', 100),
      jsonb_build_object('id', 'retro', 'label', 'Retro', 'min', 300),
      jsonb_build_object('id', 'flamme', 'label', 'Flamme', 'min', 600),
      jsonb_build_object('id', 'galaxie', 'label', 'Galaxie', 'min', 1000))) end;
$$;
create or replace function set_card_style(p_player uuid, p_style text) returns void
language plpgsql security definer set search_path = public as $$
declare
  need int := case p_style when 'classic' then 0 when 'neon' then 100 when 'retro' then 300 when 'flamme' then 600 when 'galaxie' then 1000 end;
begin
  if not is_player_owner(p_player) then raise exception 'Keine Berechtigung.'; end if;
  if need is null then raise exception 'Unbekanntes Design.'; end if;
  if (select coalesce(sum(amount) filter (where amount > 0), 0) from points_ledger where player_id = p_player) < need then
    raise exception 'Dieses Design schaltest du ab % gesammelten Punkten frei.', need;
  end if;
  update players set card_style = p_style where id = p_player;
end $$;

-- ───────────── Aufstieg erkennen (für die Mitteilung „Du bist aufgestiegen“) ─────────────
alter table players add column if not exists last_tier text;
create or replace function check_tier_up(p_player uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  order_ text[] := array['weiss', 'bronze', 'silber', 'gold', 'platin', 'diamant'];
  now_tier text;
  before text;
begin
  now_tier := rating_breakdown(p_player) ->> 'tier';
  select last_tier into before from players where id = p_player;
  update players set last_tier = now_tier where id = p_player and last_tier is distinct from now_tier;
  return jsonb_build_object('up', before is not null and array_position(order_, now_tier) > array_position(order_, before), 'tier', now_tier, 'before', before);
end $$;
revoke execute on function check_tier_up(uuid) from public, anon, authenticated;
grant execute on function check_tier_up(uuid) to service_role;
update players set last_tier = rating_breakdown(id) ->> 'tier' where last_tier is null and anonymized_at is null;

-- ───────────── Highlight-Videos (nur Links, Freigabe durch Eltern) ─────────────
create table if not exists player_videos (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references players (id),
  url text not null check (length(url) <= 300 and url ~ '^https://(www\.|m\.)?(youtube\.com|youtu\.be|vimeo\.com|instagram\.com|tiktok\.com)/'),
  title text not null check (length(title) between 2 and 80),
  added_by uuid not null references profiles (id),
  approved_at timestamptz,
  approved_by uuid references profiles (id),
  removed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table player_videos enable row level security;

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
  if (select count(*) from player_videos where player_id = p_player and removed_at is null) >= 12 then raise exception 'Höchstens 12 Videos.'; end if;
  ok := pl.guardian_user_id is null or pl.guardian_user_id = auth.uid();
  insert into player_videos (player_id, url, title, added_by, approved_at, approved_by)
  values (p_player, trim(p_url), trim(p_title), auth.uid(), case when ok then now() end, case when ok then auth.uid() end) returning id into vid;
  return jsonb_build_object('id', vid, 'needs_parent', not ok);
end $$;

create or replace function review_video(p_video uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from player_videos v join players p on p.id = v.player_id
                  where v.id = p_video and (p.guardian_user_id = auth.uid() or (p.guardian_user_id is null and p.own_user_id = auth.uid()))) then
    raise exception 'Videos geben die Eltern frei.';
  end if;
  if p_accept then update player_videos set approved_at = now(), approved_by = auth.uid(), removed_at = null where id = p_video;
  else update player_videos set removed_at = now() where id = p_video; end if;
end $$;

create or replace function remove_video(p_video uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update player_videos set removed_at = now() where id = p_video and removed_at is null and is_player_owner(player_id);
  if not found then raise exception 'Video nicht gefunden.'; end if;
end $$;

create or replace function player_videos_for(p_player uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'url', v.url, 'title', v.title, 'approved', v.approved_at is not null, 'at', v.created_at,
           'can_approve', (select p.guardian_user_id = auth.uid() or (p.guardian_user_id is null and p.own_user_id = auth.uid()) from players p where p.id = v.player_id))
           order by v.created_at desc), '[]'::jsonb)
    from player_videos v
   where v.player_id = p_player and v.removed_at is null
     and (is_player_owner(p_player) or (is_trainer_of(p_player) and v.approved_at is not null));
$$;

-- ───────────── Rechte ─────────────
revoke truncate, trigger, references on feedback_phrases, team_goals, mvp_votes, player_videos from anon, authenticated;
revoke execute on function feedback_options(uuid), submit_rating(uuid, uuid, uuid, jsonb, text, text), rating_feedback(uuid), vote_mvp(uuid, uuid, uuid),
  mvp_result(uuid, uuid), my_mvp_votes(uuid), player_badges(uuid), compare_players(uuid, uuid), card_styles(uuid), set_card_style(uuid, text),
  add_video(uuid, text, text), review_video(uuid, boolean), remove_video(uuid), player_videos_for(uuid) from public, anon;
grant execute on function feedback_options(uuid), submit_rating(uuid, uuid, uuid, jsonb, text, text), rating_feedback(uuid), vote_mvp(uuid, uuid, uuid),
  mvp_result(uuid, uuid), my_mvp_votes(uuid), player_badges(uuid), compare_players(uuid, uuid), card_styles(uuid), set_card_style(uuid, text),
  add_video(uuid, text, text), review_video(uuid, boolean), remove_video(uuid), player_videos_for(uuid) to authenticated;
