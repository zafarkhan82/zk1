-- Spiel-Feedback: Kurz-Feedback der Spieler*innen nach dem Spiel – NUR für Trainer*innen des Teams sichtbar.
-- Datensparsam: kein Tracking, keine Weitergabe; Aufbewahrung je Anfrage (Standard: Saisonende), Export/Löschen je Spieler*in.
-- Hinweis: Keine Fremdschlüssel auf players/teams, weil die Demo diese Tabellen jede Nacht neu anlegt (feste IDs);
-- die Zugehörigkeit prüfen die Funktionen. Alle Tabellen haben RLS ohne Policies: Zugriff nur über die Funktionen.

-- ───────────────────────── Kategorien (zentral, je Verein anpassbar) ─────────────────────────
create table if not exists feedback_categories (
  id uuid primary key default gen_random_uuid(),
  club_id uuid,                       -- null = Standardliste für alle Vereine
  kind text not null check (kind in ('staerke', 'entwicklung')),
  code text not null,
  label text not null check (length(label) between 2 and 40),
  icon text not null default '⭐' check (length(icon) between 1 and 8),
  sort int not null default 0,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);
create unique index if not exists feedback_categories_code on feedback_categories (coalesce(club_id, '00000000-0000-0000-0000-000000000000'::uuid), kind, code);
alter table feedback_categories enable row level security;

insert into feedback_categories (club_id, kind, code, label, icon, sort) values
  (null, 'staerke', 'spielaufbau', 'Spielaufbau', '🧭', 1),
  (null, 'staerke', 'passqualitaet', 'Passqualität', '🎯', 2),
  (null, 'staerke', 'zweikampf', 'Zweikampfstärke', '💪', 3),
  (null, 'staerke', 'pressing', 'Pressing', '⚡', 4),
  (null, 'staerke', 'laufbereitschaft', 'Laufbereitschaft', '🏃', 5),
  (null, 'staerke', 'torgefahr', 'Torgefahr', '🥅', 6),
  (null, 'staerke', 'ballsicherheit', 'Ballsicherheit', '⚽', 7),
  (null, 'staerke', 'kommunikation', 'Kommunikation', '📣', 8),
  (null, 'staerke', 'fuehrung', 'Führung', '🧢', 9),
  (null, 'staerke', 'fairplay', 'Fair Play', '🤝', 10),
  (null, 'entwicklung', 'schwacher_fuss', 'Schwacher Fuß', '🦶', 1),
  (null, 'entwicklung', 'erster_kontakt', 'Erster Kontakt', '🧲', 2),
  (null, 'entwicklung', 'abschluss', 'Abschluss', '🥅', 3),
  (null, 'entwicklung', 'kopfball', 'Kopfball', '🙆', 4),
  (null, 'entwicklung', 'defensive', 'Defensivverhalten', '🛡️', 5),
  (null, 'entwicklung', 'kondition', 'Kondition', '🔋', 6)
on conflict do nothing;

-- Wirksame Liste eines Vereins: eigene Liste, sonst Standard
create or replace function feedback_cats(p_club uuid) returns setof feedback_categories
language sql stable security definer set search_path = public as $$
  select * from feedback_categories
   where club_id is not distinct from (case when exists (select 1 from feedback_categories where club_id = p_club) then p_club end)
$$;

-- ───────────────────────── Anfragen, Kader, Links ─────────────────────────
create table if not exists feedback_requests (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null,
  match_id uuid,
  event_id uuid,
  title text not null check (length(title) between 2 and 80),
  kickoff timestamptz not null,
  deadline timestamptz not null,
  show_praise boolean not null default false,   -- Spieler*innen sehen (nur zusammengefasst), wofür sie gelobt wurden
  retain_until date not null,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  check (deadline > kickoff)
);
create index if not exists feedback_requests_team on feedback_requests (team_id, kickoff desc);
alter table feedback_requests enable row level security;

create table if not exists feedback_squad (
  request_id uuid not null references feedback_requests(id) on delete cascade,
  player_id uuid not null,
  position text,
  jersey int,
  primary key (request_id, player_id)
);
alter table feedback_squad enable row level security;

create table if not exists feedback_tokens (
  token text primary key,
  request_id uuid not null references feedback_requests(id) on delete cascade,
  player_id uuid not null,
  created_at timestamptz not null default now(),
  unique (request_id, player_id)
);
alter table feedback_tokens enable row level security;

-- ───────────────────────── Feedback ─────────────────────────
create table if not exists match_feedback (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references feedback_requests(id) on delete cascade,
  player_id uuid not null,
  feeling smallint not null check (feeling between 1 and 5),
  good text[] not null default '{}' check (cardinality(good) <= 2),
  work text[] not null default '{}' check (cardinality(work) <= 2),
  note text check (length(note) <= 280),
  via text not null check (via in ('login', 'link')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (request_id, player_id)
);
alter table match_feedback enable row level security;

create table if not exists match_feedback_praise (
  feedback_id uuid not null references match_feedback(id) on delete cascade,
  ord smallint not null check (ord between 1 and 3),
  praised_player_id uuid not null,
  strengths text[] not null check (cardinality(strengths) between 1 and 2),
  primary key (feedback_id, ord),
  unique (feedback_id, praised_player_id)
);
create index if not exists match_feedback_praise_player on match_feedback_praise (praised_player_id);
alter table match_feedback_praise enable row level security;

-- ───────────────────────── Hilfsfunktionen ─────────────────────────
-- Saisonende (31.07.) als Standard-Aufbewahrung
create or replace function season_end(p_day date) returns date language sql immutable as $$
  select make_date(extract(year from p_day)::int + case when extract(month from p_day) >= 8 then 1 else 0 end, 7, 31)
$$;

-- Ist der Aufrufer Trainer*in der Anfrage?
create or replace function feedback_staff(p_request uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from feedback_requests r where r.id = p_request and (is_team_staff(r.team_id) or is_platform_admin()))
$$;

-- Wer füllt aus? Mit Login (Kind oder Eltern) oder mit persönlichem Link. Gibt die Spieler-ID zurück oder bricht ab.
create or replace function feedback_who(p_request uuid, p_player uuid, p_token text) returns uuid
language plpgsql stable security definer set search_path = public as $$
declare
  pid uuid;
begin
  if p_token is not null then
    select player_id into pid from feedback_tokens where token = p_token and request_id = p_request;
    if pid is null then raise exception 'Dieser Link ist ungültig.'; end if;
  else
    if p_player is null or not is_player_owner(p_player) then raise exception 'Keine Berechtigung.'; end if;
    pid := p_player;
  end if;
  if not exists (select 1 from feedback_squad where request_id = p_request and player_id = pid) then
    raise exception 'Du warst bei diesem Spiel nicht im Kader.';
  end if;
  return pid;
end $$;

-- Kader: Aufstellung (falls eingetragen) → anwesend beim Termin → zugesagt → ganzes Team
create or replace function feedback_build_squad(p_request uuid) returns int
language plpgsql security definer set search_path = public as $$
declare
  r feedback_requests;
  n int;
begin
  select * into r from feedback_requests where id = p_request;
  insert into feedback_squad (request_id, player_id, position, jersey)
  select r.id, a.player_id, coalesce(a.position, p.preferred_position), coalesce(a.jersey_number, m.jersey_number)
    from match_appearances a join players p on p.id = a.player_id
    left join team_members m on m.player_id = a.player_id and m.team_id = r.team_id and m.to_date is null
   where r.match_id is not null and a.match_id = r.match_id and a.status <> 'rejected'
  on conflict do nothing;
  get diagnostics n = row_count;
  if n = 0 and r.event_id is not null then
    insert into feedback_squad (request_id, player_id, position, jersey)
    select r.id, e.player_id, p.preferred_position, m.jersey_number
      from event_responses e join players p on p.id = e.player_id
      left join team_members m on m.player_id = e.player_id and m.team_id = r.team_id and m.to_date is null
     where e.event_id = r.event_id and (e.present is true or (e.present is null and e.status = 'zugesagt'))
    on conflict do nothing;
    get diagnostics n = row_count;
  end if;
  if n = 0 then
    insert into feedback_squad (request_id, player_id, position, jersey)
    select r.id, m.player_id, p.preferred_position, m.jersey_number
      from team_members m join players p on p.id = m.player_id and p.anonymized_at is null
     where m.team_id = r.team_id and m.status = 'approved' and m.to_date is null
    on conflict do nothing;
    get diagnostics n = row_count;
  end if;
  insert into feedback_tokens (token, request_id, player_id)
  select replace(replace(encode(extensions.gen_random_bytes(18), 'base64'), '+', '-'), '/', '_'), r.id, s.player_id
    from feedback_squad s where s.request_id = r.id
  on conflict do nothing;
  return n;
end $$;
revoke execute on function feedback_build_squad(uuid) from public, anon, authenticated;

-- ───────────────────────── Trainer*in ─────────────────────────
create or replace function create_feedback_request(
  p_team uuid, p_title text, p_kickoff timestamptz, p_deadline_hours int default 48,
  p_show_praise boolean default false, p_match uuid default null, p_event uuid default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  rid uuid;
begin
  if not (is_team_staff(p_team) or is_platform_admin()) then raise exception 'Nur Trainer*innen des Teams.'; end if;
  if p_deadline_hours is null or p_deadline_hours < 1 or p_deadline_hours > 24 * 14 then raise exception 'Frist zwischen 1 Stunde und 14 Tagen.'; end if;
  if p_match is not null and not exists (select 1 from matches where id = p_match and team_id = p_team) then raise exception 'Spiel gehört nicht zum Team.'; end if;
  if p_event is not null and not exists (select 1 from events where id = p_event and team_id = p_team) then raise exception 'Termin gehört nicht zum Team.'; end if;
  if exists (select 1 from feedback_requests where team_id = p_team and ((p_match is not null and match_id = p_match) or (p_event is not null and event_id = p_event))) then
    raise exception 'Für dieses Spiel gibt es schon eine Feedback-Anfrage.';
  end if;
  insert into feedback_requests (team_id, match_id, event_id, title, kickoff, deadline, show_praise, retain_until, created_by)
  values (p_team, p_match, p_event, trim(p_title), p_kickoff, p_kickoff + make_interval(hours => p_deadline_hours), coalesce(p_show_praise, false),
          season_end(p_kickoff::date), auth.uid())
  returning id into rid;
  perform feedback_build_squad(rid);
  return rid;
end $$;

create or replace function update_feedback_request(p_request uuid, p_deadline timestamptz default null, p_show_praise boolean default null,
                                                   p_retain_until date default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not feedback_staff(p_request) then raise exception 'Nur Trainer*innen des Teams.'; end if;
  update feedback_requests set
    deadline = coalesce(greatest(p_deadline, kickoff + interval '1 hour'), deadline),
    show_praise = coalesce(p_show_praise, show_praise),
    retain_until = coalesce(p_retain_until, retain_until)
   where id = p_request;
end $$;

-- Kader anpassen (Spieler*in dazu/weg, Position, Nummer)
create or replace function set_feedback_squad(p_request uuid, p_player uuid, p_in boolean, p_position text default null, p_jersey int default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  t uuid;
begin
  if not feedback_staff(p_request) then raise exception 'Nur Trainer*innen des Teams.'; end if;
  select team_id into t from feedback_requests where id = p_request;
  if not p_in then
    delete from feedback_squad where request_id = p_request and player_id = p_player;
    delete from feedback_tokens where request_id = p_request and player_id = p_player;
    return;
  end if;
  if not exists (select 1 from team_members where team_id = t and player_id = p_player and status = 'approved' and to_date is null) then
    raise exception 'Spieler*in ist nicht im Team.';
  end if;
  insert into feedback_squad (request_id, player_id, position, jersey) values (p_request, p_player, p_position, p_jersey)
  on conflict (request_id, player_id) do update set position = coalesce(excluded.position, feedback_squad.position),
                                                     jersey = coalesce(excluded.jersey, feedback_squad.jersey);
  insert into feedback_tokens (token, request_id, player_id)
  values (replace(replace(encode(extensions.gen_random_bytes(18), 'base64'), '+', '-'), '/', '_'), p_request, p_player) on conflict do nothing;
end $$;

create or replace function delete_feedback_request(p_request uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not feedback_staff(p_request) then raise exception 'Nur Trainer*innen des Teams.'; end if;
  delete from feedback_requests where id = p_request;
end $$;

-- Anfragen eines Teams mit Rücklauf
create or replace function feedback_requests_for(p_team uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not (is_team_staff(p_team) or is_platform_admin()) then raise exception 'Nur Trainer*innen des Teams.'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', r.id, 'title', r.title, 'kickoff', r.kickoff, 'deadline', r.deadline, 'open', now() < r.deadline,
      'squad', (select count(*) from feedback_squad s where s.request_id = r.id),
      'done', (select count(*) from match_feedback f where f.request_id = r.id),
      'feeling', (select round(avg(feeling), 1) from match_feedback f where f.request_id = r.id)) order by r.kickoff desc)
    from feedback_requests r where r.team_id = p_team), '[]'::jsonb);
end $$;

-- Rücklauf und Links (nur Trainer*in)
create or replace function feedback_status(p_request uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  r feedback_requests;
begin
  if not feedback_staff(p_request) then raise exception 'Nur Trainer*innen des Teams.'; end if;
  select * into r from feedback_requests where id = p_request;
  return jsonb_build_object(
    'request', jsonb_build_object('id', r.id, 'team_id', r.team_id, 'title', r.title, 'kickoff', r.kickoff, 'deadline', r.deadline,
                                  'show_praise', r.show_praise, 'retain_until', r.retain_until, 'open', now() < r.deadline,
                                  'team', (select c.name || ' ' || t.name from teams t join clubs c on c.id = t.club_id where t.id = r.team_id)),
    'squad', coalesce((select jsonb_agg(jsonb_build_object(
        'player_id', s.player_id, 'nickname', p.nickname, 'position', s.position, 'jersey', s.jersey,
        'has_login', p.own_user_id is not null, 'token', k.token,
        'done', f.id is not null, 'at', f.updated_at) order by f.id is not null, p.nickname)
      from feedback_squad s join players p on p.id = s.player_id
      left join feedback_tokens k on k.request_id = s.request_id and k.player_id = s.player_id
      left join match_feedback f on f.request_id = s.request_id and f.player_id = s.player_id
     where s.request_id = p_request), '[]'::jsonb),
    'team_players', coalesce((select jsonb_agg(jsonb_build_object('player_id', p.id, 'nickname', p.nickname) order by p.nickname)
      from team_members m join players p on p.id = m.player_id
     where m.team_id = r.team_id and m.status = 'approved' and m.to_date is null
       and not exists (select 1 from feedback_squad s where s.request_id = p_request and s.player_id = p.id)), '[]'::jsonb));
end $$;

-- Auswertung eines Spiels (nur Trainer*in)
create or replace function feedback_report(p_request uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  r feedback_requests;
  club uuid;
begin
  if not feedback_staff(p_request) then raise exception 'Nur Trainer*innen des Teams.'; end if;
  select * into r from feedback_requests where id = p_request;
  select club_id into club from teams where id = r.team_id;
  return jsonb_build_object(
    'count', (select count(*) from match_feedback where request_id = p_request),
    'squad', (select count(*) from feedback_squad where request_id = p_request),
    'feeling', (select round(avg(feeling), 1) from match_feedback where request_id = p_request),
    'feelings', (select jsonb_object_agg(v, coalesce((select count(*) from match_feedback where request_id = p_request and feeling = v), 0)) from generate_series(1, 5) v),
    'strengths', coalesce((select jsonb_agg(jsonb_build_object('code', code, 'n', n) order by n desc, code) from (
        select unnest(pr.strengths) code, count(*) n from match_feedback f join match_feedback_praise pr on pr.feedback_id = f.id
         where f.request_id = p_request group by 1) x), '[]'::jsonb),
    'praise', coalesce((select jsonb_agg(jsonb_build_object('player_id', s.player_id, 'nickname', p.nickname,
        'n', (select count(*) from match_feedback f join match_feedback_praise pr on pr.feedback_id = f.id where f.request_id = p_request and pr.praised_player_id = s.player_id),
        'strengths', coalesce((select jsonb_object_agg(code, n) from (select unnest(pr.strengths) code, count(*) n from match_feedback f join match_feedback_praise pr on pr.feedback_id = f.id
                                where f.request_id = p_request and pr.praised_player_id = s.player_id group by 1) y), '{}'::jsonb),
        'season_praise', (select count(*) from match_feedback_praise pr join match_feedback f on f.id = pr.feedback_id join feedback_requests q on q.id = f.request_id
                           where pr.praised_player_id = s.player_id and q.team_id = r.team_id and q.kickoff >= (season_end(r.kickoff::date) - interval '1 year'))
      ) order by p.nickname) from feedback_squad s join players p on p.id = s.player_id where s.request_id = p_request), '[]'::jsonb),
    'notes', coalesce((select jsonb_agg(jsonb_build_object('nickname', p.nickname, 'note', f.note, 'feeling', f.feeling) order by f.updated_at desc)
        from match_feedback f join players p on p.id = f.player_id where f.request_id = p_request and coalesce(trim(f.note), '') <> ''), '[]'::jsonb),
    'self_good', coalesce((select jsonb_object_agg(code, n) from (select unnest(good) code, count(*) n from match_feedback where request_id = p_request group by 1) x), '{}'::jsonb),
    'self_work', coalesce((select jsonb_object_agg(code, n) from (select unnest(work) code, count(*) n from match_feedback where request_id = p_request group by 1) x), '{}'::jsonb),
    'categories', (select jsonb_agg(jsonb_build_object('kind', kind, 'code', code, 'label', label, 'icon', icon) order by kind, sort) from feedback_cats(club)));
end $$;

-- Saison-Auswertung einer Spieler*in (nur Trainer*in des Teams)
create or replace function feedback_player_season(p_player uuid, p_team uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  club uuid;
  since date := season_end(go_today()) - interval '1 year';
begin
  if not (is_team_staff(p_team) or is_platform_admin()) then raise exception 'Nur Trainer*innen des Teams.'; end if;
  if not exists (select 1 from team_members where team_id = p_team and player_id = p_player) then raise exception 'Spieler*in ist nicht im Team.'; end if;
  select club_id into club from teams where id = p_team;
  return jsonb_build_object(
    'nickname', (select nickname from players where id = p_player),
    'games', coalesce((select jsonb_agg(jsonb_build_object('title', q.title, 'kickoff', q.kickoff, 'feeling', f.feeling, 'note', f.note,
        'praised', (select count(*) from match_feedback g join match_feedback_praise pr on pr.feedback_id = g.id where g.request_id = q.id and pr.praised_player_id = p_player),
        'in_squad', exists (select 1 from feedback_squad s where s.request_id = q.id and s.player_id = p_player)) order by q.kickoff)
      from feedback_requests q left join match_feedback f on f.request_id = q.id and f.player_id = p_player
     where q.team_id = p_team and q.kickoff >= since), '[]'::jsonb),
    'from_team', coalesce((select jsonb_object_agg(code, n) from (select unnest(pr.strengths) code, count(*) n
        from match_feedback_praise pr join match_feedback f on f.id = pr.feedback_id join feedback_requests q on q.id = f.request_id
       where pr.praised_player_id = p_player and q.team_id = p_team and q.kickoff >= since group by 1) x), '{}'::jsonb),
    'self_good', coalesce((select jsonb_object_agg(code, n) from (select unnest(f.good) code, count(*) n
        from match_feedback f join feedback_requests q on q.id = f.request_id where f.player_id = p_player and q.team_id = p_team and q.kickoff >= since group by 1) x), '{}'::jsonb),
    'self_work', coalesce((select jsonb_object_agg(code, n) from (select unnest(f.work) code, count(*) n
        from match_feedback f join feedback_requests q on q.id = f.request_id where f.player_id = p_player and q.team_id = p_team and q.kickoff >= since group by 1) x), '{}'::jsonb),
    'categories', (select jsonb_agg(jsonb_build_object('kind', kind, 'code', code, 'label', label, 'icon', icon) order by kind, sort) from feedback_cats(club)));
end $$;

-- Saison-Überblick: Lob je Spieler*in, „noch nie gelobt“ (nur intern)
create or replace function feedback_team_overview(p_team uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  since date := season_end(go_today()) - interval '1 year';
begin
  if not (is_team_staff(p_team) or is_platform_admin()) then raise exception 'Nur Trainer*innen des Teams.'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('player_id', p.id, 'nickname', p.nickname,
      'games', (select count(*) from feedback_squad s join feedback_requests q on q.id = s.request_id where s.player_id = p.id and q.team_id = p_team and q.kickoff >= since),
      'given', (select count(*) from match_feedback f join feedback_requests q on q.id = f.request_id where f.player_id = p.id and q.team_id = p_team and q.kickoff >= since),
      'praised', (select count(*) from match_feedback_praise pr join match_feedback f on f.id = pr.feedback_id join feedback_requests q on q.id = f.request_id
                   where pr.praised_player_id = p.id and q.team_id = p_team and q.kickoff >= since)) order by p.nickname)
    from team_members m join players p on p.id = m.player_id where m.team_id = p_team and m.status = 'approved' and m.to_date is null), '[]'::jsonb);
end $$;

-- ───────────────────────── Spieler*in ─────────────────────────
-- Formular laden (Login: p_player; ohne Login: p_token)
create or replace function feedback_form(p_request uuid default null, p_player uuid default null, p_token text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  rid uuid := p_request;
  pid uuid;
  r feedback_requests;
  club uuid;
  f match_feedback;
begin
  if p_token is not null and rid is null then select request_id into rid from feedback_tokens where token = p_token; end if;
  if rid is null then raise exception 'Dieser Link ist ungültig.'; end if;
  pid := feedback_who(rid, p_player, p_token);
  select * into r from feedback_requests where id = rid;
  select club_id into club from teams where id = r.team_id;
  select * into f from match_feedback where request_id = rid and player_id = pid;
  return jsonb_build_object(
    'request', jsonb_build_object('id', r.id, 'title', r.title, 'kickoff', r.kickoff, 'deadline', r.deadline, 'open', now() < r.deadline,
                                  'show_praise', r.show_praise,
                                  'team', (select c.name || ' ' || t.name from teams t join clubs c on c.id = t.club_id where t.id = r.team_id)),
    'me', jsonb_build_object('player_id', pid, 'nickname', (select nickname from players where id = pid)),
    'mates', coalesce((select jsonb_agg(jsonb_build_object('player_id', s.player_id, 'nickname', p.nickname, 'position', s.position, 'jersey', s.jersey)
                         order by case s.position when 'Tor' then 1 when 'Abwehr' then 2 when 'Mittelfeld' then 3 when 'Sturm' then 4 else 5 end, p.nickname)
                       from feedback_squad s join players p on p.id = s.player_id where s.request_id = rid and s.player_id <> pid), '[]'::jsonb),
    'categories', (select jsonb_agg(jsonb_build_object('kind', kind, 'code', code, 'label', label, 'icon', icon) order by kind, sort)
                     from feedback_cats(club) where active),
    'mine', case when f.id is null then null else jsonb_build_object('feeling', f.feeling, 'good', f.good, 'work', f.work, 'note', f.note,
              'praise', coalesce((select jsonb_agg(jsonb_build_object('player_id', praised_player_id, 'strengths', strengths) order by ord)
                                    from match_feedback_praise where feedback_id = f.id), '[]'::jsonb)) end);
end $$;

-- Absenden bzw. ändern (bis zur Frist). Alle Regeln werden hier geprüft.
create or replace function submit_match_feedback(p_request uuid, p_player uuid, p_token text, p_feeling int,
                                                 p_praise jsonb, p_good text[], p_work text[], p_note text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  pid uuid;
  r feedback_requests;
  club uuid;
  fid uuid;
  item jsonb;
  i int := 0;
  seen uuid[] := '{}';
  mate uuid;
  st text[];
  first boolean;
begin
  pid := feedback_who(p_request, p_player, p_token);
  select * into r from feedback_requests where id = p_request;
  if now() >= r.deadline then raise exception 'Die Frist für dieses Feedback ist abgelaufen.'; end if;
  select club_id into club from teams where id = r.team_id;
  if p_feeling is null or p_feeling < 1 or p_feeling > 5 then raise exception 'Bitte wähle, wie das Spiel für dich war (1 bis 5).'; end if;
  if cardinality(coalesce(p_good, '{}')) > 2 or cardinality(coalesce(p_work, '{}')) > 2 then raise exception 'Bitte wähle höchstens 2 pro Frage.'; end if;
  if exists (select 1 from unnest(coalesce(p_good, '{}')) c where c not in (select code from feedback_cats(club) where kind = 'staerke' and active)) then
    raise exception 'Unbekannte Stärke.'; end if;
  if exists (select 1 from unnest(coalesce(p_work, '{}')) c where c not in (select code from feedback_cats(club) where kind = 'entwicklung' and active)) then
    raise exception 'Unbekanntes Entwicklungsthema.'; end if;
  if (select count(distinct c) from unnest(coalesce(p_good, '{}')) c) <> cardinality(coalesce(p_good, '{}'))
     or (select count(distinct c) from unnest(coalesce(p_work, '{}')) c) <> cardinality(coalesce(p_work, '{}')) then
    raise exception 'Doppelte Auswahl.'; end if;
  if length(coalesce(p_note, '')) > 280 then raise exception 'Höchstens 280 Zeichen.'; end if;
  if jsonb_typeof(coalesce(p_praise, '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_praise, '[]'::jsonb)) > 3 then
    raise exception 'Wähle höchstens 3 Mitspieler*innen.'; end if;
  -- Mitspieler*innen prüfen (vor dem Speichern)
  for item in select * from jsonb_array_elements(coalesce(p_praise, '[]'::jsonb)) loop
    mate := (item ->> 'player_id')::uuid;
    st := array(select jsonb_array_elements_text(coalesce(item -> 'strengths', '[]'::jsonb)));
    if mate = pid then raise exception 'Du kannst dich nicht selbst loben.'; end if;
    if mate = any(seen) then raise exception 'Jede*n Mitspieler*in nur einmal wählen.'; end if;
    if not exists (select 1 from feedback_squad where request_id = p_request and player_id = mate) then raise exception 'Mitspieler*in war nicht im Kader.'; end if;
    if cardinality(st) < 1 or cardinality(st) > 2 then raise exception 'Wähle 1 oder 2 Stärken pro Mitspieler*in.'; end if;
    if (select count(distinct c) from unnest(st) c) <> cardinality(st) then raise exception 'Doppelte Auswahl.'; end if;
    if exists (select 1 from unnest(st) c where c not in (select code from feedback_cats(club) where kind = 'staerke' and active)) then raise exception 'Unbekannte Stärke.'; end if;
    seen := seen || mate;
  end loop;

  first := not exists (select 1 from match_feedback where request_id = p_request and player_id = pid);
  insert into match_feedback (request_id, player_id, feeling, good, work, note, via)
  values (p_request, pid, p_feeling, coalesce(p_good, '{}'), coalesce(p_work, '{}'), nullif(trim(p_note), ''), case when p_token is null then 'login' else 'link' end)
  on conflict (request_id, player_id) do update set feeling = excluded.feeling, good = excluded.good, work = excluded.work, note = excluded.note,
                                                     via = excluded.via, updated_at = now()
  returning id into fid;
  delete from match_feedback_praise where feedback_id = fid;
  for item in select * from jsonb_array_elements(coalesce(p_praise, '[]'::jsonb)) loop
    i := i + 1;
    insert into match_feedback_praise (feedback_id, ord, praised_player_id, strengths)
    values (fid, i, (item ->> 'player_id')::uuid, array(select jsonb_array_elements_text(item -> 'strengths')));
  end loop;
  -- Dankeschön: einmalig 10 Punkte für das erste Feedback zu diesem Spiel
  if first then
    insert into points_ledger (player_id, amount, reason, ref_id) values (pid, 10, 'Spiel-Feedback abgegeben', fid);
  end if;
  return jsonb_build_object('id', fid, 'first', first, 'points', case when first then 10 else 0 end);
end $$;

-- Offene Feedbacks einer Spieler*in (für Startseite/Termin)
create or replace function my_open_feedback(p_player uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_player_owner(p_player) then raise exception 'Keine Berechtigung.'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'title', r.title, 'kickoff', r.kickoff, 'deadline', r.deadline,
                     'done', exists (select 1 from match_feedback f where f.request_id = r.id and f.player_id = p_player)) order by r.kickoff desc)
    from feedback_requests r join feedback_squad s on s.request_id = r.id and s.player_id = p_player
   where now() < r.deadline and r.kickoff <= now()), '[]'::jsonb);
end $$;

-- Wofür wurde ich gelobt? Nur zusammengefasst, nie von wem, nur wenn der Trainer es eingeschaltet hat.
create or replace function my_feedback_praise(p_player uuid, p_token text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  pid uuid := p_player;
  club uuid;
begin
  if p_token is not null then select player_id into pid from feedback_tokens where token = p_token; end if;
  if pid is null or (p_token is null and not is_player_owner(pid)) then raise exception 'Keine Berechtigung.'; end if;
  select t.club_id into club from team_members m join teams t on t.id = m.team_id where m.player_id = pid and m.to_date is null limit 1;
  return coalesce((select jsonb_agg(jsonb_build_object('code', x.code, 'n', x.n, 'label', c.label, 'icon', c.icon) order by x.n desc, c.sort)
    from (select unnest(pr.strengths) code, count(*) n
            from match_feedback_praise pr join match_feedback f on f.id = pr.feedback_id join feedback_requests q on q.id = f.request_id
           where pr.praised_player_id = pid and q.show_praise and q.kickoff >= season_end(go_today()) - interval '1 year'
           group by 1) x
    left join feedback_cats(club) c on c.code = x.code and c.kind = 'staerke'), '[]'::jsonb);
end $$;

-- ───────────────────────── Datenschutz: Export, Löschen, Aufbewahrung ─────────────────────────
create or replace function feedback_export(p_player uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not (is_player_owner(p_player) or is_trainer_of(p_player) or is_platform_admin()) then raise exception 'Keine Berechtigung.'; end if;
  return jsonb_build_object(
    'player', (select nickname from players where id = p_player),
    'exported_at', now(),
    'written', coalesce((select jsonb_agg(jsonb_build_object('game', q.title, 'kickoff', q.kickoff, 'feeling', f.feeling, 'good', f.good, 'work', f.work,
                  'note', f.note, 'praised', (select jsonb_agg(jsonb_build_object('player', p.nickname, 'strengths', pr.strengths) order by pr.ord)
                                                from match_feedback_praise pr join players p on p.id = pr.praised_player_id where pr.feedback_id = f.id))
                  order by q.kickoff)
                from match_feedback f join feedback_requests q on q.id = f.request_id where f.player_id = p_player), '[]'::jsonb),
    -- Lob von anderen: nur Stärken, ohne Namen
    'received', coalesce((select jsonb_agg(jsonb_build_object('game', q.title, 'kickoff', q.kickoff, 'strengths', pr.strengths) order by q.kickoff)
                from match_feedback_praise pr join match_feedback f on f.id = pr.feedback_id join feedback_requests q on q.id = f.request_id
               where pr.praised_player_id = p_player), '[]'::jsonb));
end $$;

create or replace function feedback_delete_player(p_player uuid) returns int
language plpgsql security definer set search_path = public as $$
declare
  n int;
  m int;
begin
  if not (is_player_owner(p_player) or is_trainer_of(p_player) or is_platform_admin()) then raise exception 'Keine Berechtigung.'; end if;
  delete from match_feedback where player_id = p_player;
  get diagnostics n = row_count;
  delete from match_feedback_praise where praised_player_id = p_player;
  get diagnostics m = row_count;
  delete from feedback_tokens where player_id = p_player;
  delete from feedback_squad where player_id = p_player;
  return n + m;
end $$;

-- Aufbewahrung: abgelaufene Anfragen samt Feedback löschen (täglich)
create or replace function feedback_retention() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  delete from feedback_requests where retain_until < go_today();
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function feedback_retention() from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    perform cron.schedule('go4pro-feedback-retention', '29 3 * * *', 'select public.feedback_retention()');
  end if;
end $$;

-- ───────────────────────── Kategorien bearbeiten (Vereins-Admin) ─────────────────────────
create or replace function feedback_categories_for(p_club uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('own', exists (select 1 from feedback_categories where club_id = p_club),
    'items', coalesce(jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'code', code, 'label', label, 'icon', icon, 'sort', sort, 'active', active) order by kind, sort), '[]'::jsonb))
  from feedback_cats(p_club)
$$;

create or replace function save_feedback_category(p_club uuid, p_kind text, p_code text, p_label text, p_icon text, p_sort int, p_active boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  code_ text := coalesce(nullif(p_code, ''), regexp_replace(lower(trim(p_label)), '[^a-z0-9]+', '_', 'g'));
begin
  if not (is_club_admin(p_club) or is_platform_admin()) then raise exception 'Nur Vereins-Admins.'; end if;
  if p_kind not in ('staerke', 'entwicklung') then raise exception 'Unbekannte Art.'; end if;
  -- erste Änderung: Standardliste als eigene Vereinsliste übernehmen
  if not exists (select 1 from feedback_categories where club_id = p_club) then
    insert into feedback_categories (club_id, kind, code, label, icon, sort, active)
    select p_club, kind, code, label, icon, sort, active from feedback_categories where club_id is null;
  end if;
  insert into feedback_categories (club_id, kind, code, label, icon, sort, active)
  values (p_club, p_kind, code_, trim(p_label), coalesce(nullif(trim(p_icon), ''), '⭐'), coalesce(p_sort, 99), coalesce(p_active, true))
  on conflict (coalesce(club_id, '00000000-0000-0000-0000-000000000000'::uuid), kind, code)
  do update set label = excluded.label, icon = excluded.icon, sort = excluded.sort, active = excluded.active, updated_at = now();
end $$;

-- ───────────────────────── Rechte ─────────────────────────
revoke execute on function feedback_cats(uuid), feedback_staff(uuid), feedback_who(uuid, uuid, text) from public, anon, authenticated;
revoke execute on function create_feedback_request(uuid, text, timestamptz, int, boolean, uuid, uuid), update_feedback_request(uuid, timestamptz, boolean, date),
  set_feedback_squad(uuid, uuid, boolean, text, int), delete_feedback_request(uuid), feedback_requests_for(uuid), feedback_status(uuid),
  feedback_report(uuid), feedback_player_season(uuid, uuid), feedback_team_overview(uuid), my_open_feedback(uuid),
  feedback_export(uuid), feedback_delete_player(uuid), feedback_categories_for(uuid), save_feedback_category(uuid, text, text, text, text, int, boolean)
  from public, anon;
grant execute on function create_feedback_request(uuid, text, timestamptz, int, boolean, uuid, uuid), update_feedback_request(uuid, timestamptz, boolean, date),
  set_feedback_squad(uuid, uuid, boolean, text, int), delete_feedback_request(uuid), feedback_requests_for(uuid), feedback_status(uuid),
  feedback_report(uuid), feedback_player_season(uuid, uuid), feedback_team_overview(uuid), my_open_feedback(uuid),
  feedback_export(uuid), feedback_delete_player(uuid), feedback_categories_for(uuid), save_feedback_category(uuid, text, text, text, text, int, boolean)
  to authenticated;
-- Formular und Absenden auch ohne Login (nur mit persönlichem Link)
revoke execute on function feedback_form(uuid, uuid, text), submit_match_feedback(uuid, uuid, text, int, jsonb, text[], text[], text), my_feedback_praise(uuid, text) from public;
grant execute on function feedback_form(uuid, uuid, text), submit_match_feedback(uuid, uuid, text, int, jsonb, text[], text[], text), my_feedback_praise(uuid, text) to anon, authenticated;
