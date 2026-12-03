-- Go4Pro 0036: Team-Organisation für Eltern und Trainer*innen.
--   1. Termine mit Zu-/Absagen und Anwesenheit   2. Spielort und Fahrgemeinschaften
--   3. Trainingsplanung mit Übungsbibliothek     4. Trainer-Notizen pro Spieler*in   5. Teamkasse und Beiträge

-- Zugehörigkeit: Familie (Eltern/Kind) eines Teams
create or replace function is_team_family(p_team uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from team_members m join players p on p.id = m.player_id
                  where m.team_id = p_team and m.status = 'approved' and m.to_date is null
                    and (p.guardian_user_id = auth.uid() or p.own_user_id = auth.uid()));
$$;
create or replace function can_see_team(p_team uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_team_staff(p_team) or is_team_family(p_team) or is_platform_admin();
$$;
revoke execute on function is_team_family(uuid), can_see_team(uuid) from public, anon, authenticated;

-- ───────────── 1. Termine ─────────────
create table if not exists events (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references teams (id),
  kind text not null check (kind in ('training', 'spiel', 'turnier', 'sonstiges')),
  title text not null check (length(title) between 2 and 120),
  starts_at timestamptz not null,
  ends_at timestamptz,
  meet_at timestamptz,
  location_name text check (length(location_name) <= 120),
  address text check (length(address) <= 200),
  notes text check (length(notes) <= 1000),
  match_id uuid references matches (id),
  encounter_id uuid references encounters (id),
  respond_until timestamptz,
  cancelled_at timestamptz,
  created_by uuid not null references profiles (id),
  created_at timestamptz not null default now()
);
create index if not exists events_team_start on events (team_id, starts_at);
alter table events enable row level security;

create table if not exists event_responses (
  event_id uuid not null references events (id),
  player_id uuid not null references players (id),
  status text not null check (status in ('zugesagt', 'abgesagt', 'vielleicht')),
  note text check (length(note) <= 200),
  responded_by uuid references profiles (id),
  updated_at timestamptz not null default now(),
  present boolean,
  present_set_by uuid references profiles (id),
  primary key (event_id, player_id)
);
alter table event_responses enable row level security;

create or replace function save_event(p_id uuid, p_team uuid, p_kind text, p_title text, p_starts timestamptz, p_ends timestamptz,
                                      p_meet timestamptz, p_location text, p_address text, p_notes text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  eid uuid := p_id;
begin
  if not (is_team_staff(p_team) or is_platform_admin()) then raise exception 'Termine legen Trainer*innen des Teams an.'; end if;
  if length(trim(coalesce(p_title, ''))) < 2 then raise exception 'Bitte einen Titel angeben.'; end if;
  if p_ends is not null and p_ends < p_starts then raise exception 'Das Ende liegt vor dem Beginn.'; end if;
  if eid is null then
    insert into events (team_id, kind, title, starts_at, ends_at, meet_at, location_name, address, notes, created_by)
    values (p_team, p_kind, trim(p_title), p_starts, p_ends, p_meet, nullif(trim(p_location), ''), nullif(trim(p_address), ''), nullif(trim(p_notes), ''), auth.uid())
    returning id into eid;
  else
    update events set kind = p_kind, title = trim(p_title), starts_at = p_starts, ends_at = p_ends, meet_at = p_meet,
                      location_name = nullif(trim(p_location), ''), address = nullif(trim(p_address), ''), notes = nullif(trim(p_notes), '')
     where id = eid and team_id = p_team;
    if not found then raise exception 'Termin nicht gefunden.'; end if;
  end if;
  return eid;
end $$;

create or replace function cancel_event(p_event uuid, p_cancel boolean default true) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from events where id = p_event and (is_team_staff(team_id) or is_platform_admin())) then raise exception 'Keine Berechtigung.'; end if;
  update events set cancelled_at = case when p_cancel then now() end where id = p_event;
end $$;

-- Termine: für eine*n Spieler*in (Eltern/Kind) oder alle Teams der Trainerin/des Trainers (p_player null)
create or replace function my_events(p_player uuid default null, p_days_back int default 1, p_days_ahead int default 45) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  tids uuid[];
begin
  if p_player is not null then
    if not is_player_owner(p_player) then raise exception 'Keine Berechtigung.'; end if;
    tids := array(select team_id from team_members where player_id = p_player and status = 'approved' and to_date is null);
  else
    tids := array(select team_id from team_staff where user_id = auth.uid() and status = 'approved' and to_date is null
                  union select t.id from teams t where t.active and is_club_admin(t.club_id));
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'id', e.id, 'team_id', e.team_id, 'team', (select c.name || ' ' || t.name from teams t join clubs c on c.id = t.club_id where t.id = e.team_id),
      'kind', e.kind, 'title', e.title, 'starts_at', e.starts_at, 'ends_at', e.ends_at, 'meet_at', e.meet_at,
      'location', e.location_name, 'address', e.address, 'cancelled', e.cancelled_at is not null,
      'my_status', case when p_player is not null then (select status from event_responses r where r.event_id = e.id and r.player_id = p_player) end,
      'yes', (select count(*) from event_responses r where r.event_id = e.id and r.status = 'zugesagt'),
      'no', (select count(*) from event_responses r where r.event_id = e.id and r.status = 'abgesagt'),
      'members', (select count(*) from team_members m where m.team_id = e.team_id and m.status = 'approved' and m.to_date is null),
      'rides', (select count(*) from rides rd where rd.event_id = e.id and rd.cancelled_at is null),
      'has_plan', exists (select 1 from training_plans tp where tp.event_id = e.id))
      order by e.starts_at), '[]'::jsonb)
    from events e
   where e.team_id = any (tids) and e.starts_at > now() - make_interval(days => p_days_back) and e.starts_at < now() + make_interval(days => p_days_ahead));
end $$;

create or replace function respond_event(p_event uuid, p_player uuid, p_status text, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  e events;
begin
  select * into e from events where id = p_event;
  if not found or e.cancelled_at is not null then raise exception 'Termin nicht gefunden oder abgesagt.'; end if;
  if not (is_player_owner(p_player) or is_team_staff(e.team_id)) then raise exception 'Keine Berechtigung.'; end if;
  if not exists (select 1 from team_members where team_id = e.team_id and player_id = p_player and status = 'approved' and to_date is null) then
    raise exception 'Nicht in diesem Team.';
  end if;
  if e.starts_at < now() - interval '2 hours' and not is_team_staff(e.team_id) then raise exception 'Der Termin ist schon vorbei.'; end if;
  insert into event_responses (event_id, player_id, status, note, responded_by, updated_at)
  values (p_event, p_player, p_status, nullif(trim(p_note), ''), auth.uid(), now())
  on conflict (event_id, player_id) do update set status = excluded.status, note = excluded.note, responded_by = excluded.responded_by, updated_at = now();
end $$;

create or replace function set_attendance(p_event uuid, p_player uuid, p_present boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  e events;
begin
  select * into e from events where id = p_event;
  if not found or not (is_team_staff(e.team_id) or is_platform_admin()) then raise exception 'Anwesenheit tragen Trainer*innen ein.'; end if;
  insert into event_responses (event_id, player_id, status, responded_by, present, present_set_by)
  values (p_event, p_player, case when p_present then 'zugesagt' else 'abgesagt' end, auth.uid(), p_present, auth.uid())
  on conflict (event_id, player_id) do update set present = p_present, present_set_by = auth.uid();
end $$;

-- Termin-Details: Zu-/Absagen (Familien sehen Namen, Trainer*innen auch Notizen), Fahrgemeinschaften, Trainingsplan
create or replace function event_detail(p_event uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  e events;
  staff boolean;
begin
  select * into e from events where id = p_event;
  if not found or not can_see_team(e.team_id) then raise exception 'Termin nicht gefunden.'; end if;
  staff := is_team_staff(e.team_id) or is_platform_admin();
  return jsonb_build_object(
    'event', to_jsonb(e) - 'created_by', 'staff', staff,
    'team', (select c.name || ' ' || t.name from teams t join clubs c on c.id = t.club_id where t.id = e.team_id),
    'players', (select coalesce(jsonb_agg(jsonb_build_object(
        'player_id', p.id, 'nickname', p.nickname, 'avatar', p.avatar, 'jersey', m.jersey_number,
        'status', r.status, 'note', case when staff or is_player_owner(p.id) then r.note end, 'present', r.present,
        'mine', is_player_owner(p.id)) order by m.jersey_number nulls last, p.nickname), '[]'::jsonb)
        from team_members m join players p on p.id = m.player_id
        left join event_responses r on r.event_id = e.id and r.player_id = p.id
       where m.team_id = e.team_id and m.status = 'approved' and m.to_date is null and p.anonymized_at is null),
    'rides', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', rd.id, 'driver', (select display_name from profiles where id = rd.driver_user_id), 'mine', rd.driver_user_id = auth.uid(),
        'seats', rd.seats, 'from', rd.from_text, 'departs_at', rd.departs_at, 'direction', rd.direction, 'note', rd.note,
        'passengers', (select coalesce(jsonb_agg(jsonb_build_object('player_id', p.id, 'nickname', p.nickname, 'mine', is_player_owner(p.id))), '[]'::jsonb)
                         from ride_passengers rp join players p on p.id = rp.player_id where rp.ride_id = rd.id)) order by rd.departs_at nulls last), '[]'::jsonb)
        from rides rd where rd.event_id = e.id and rd.cancelled_at is null),
    'plan', (select to_jsonb(tp) - 'created_by' from training_plans tp where tp.event_id = e.id limit 1));
end $$;

-- Termin aus dem Spielplan übernehmen (Spiele der nächsten 45 Tage)
create or replace function sync_match_events(p_team uuid) returns int
language plpgsql security definer set search_path = public as $$
declare
  n int;
begin
  if not (is_team_staff(p_team) or is_platform_admin()) then raise exception 'Keine Berechtigung.'; end if;
  insert into events (team_id, kind, title, starts_at, meet_at, location_name, match_id, created_by)
  select p_team, 'spiel', case when m.is_home then 'Heimspiel gegen ' else 'Auswärts bei ' end || m.opponent, m.kickoff, m.kickoff - interval '45 minutes',
         m.venue, m.id, auth.uid()
    from matches m
   where m.team_id = p_team and m.kickoff > now() and m.kickoff < now() + interval '45 days'
     and not exists (select 1 from events e where e.match_id = m.id);
  get diagnostics n = row_count;
  return n;
end $$;

-- ───────────── 2. Fahrgemeinschaften ─────────────
create table if not exists rides (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events (id),
  driver_user_id uuid not null references profiles (id),
  direction text not null default 'beide' check (direction in ('hin', 'zurück', 'beide')),
  seats int not null check (seats between 1 and 8),
  from_text text check (length(from_text) <= 120),
  departs_at timestamptz,
  note text check (length(note) <= 200),
  cancelled_at timestamptz,
  created_at timestamptz not null default now()
);
alter table rides enable row level security;
create table if not exists ride_passengers (
  ride_id uuid not null references rides (id),
  player_id uuid not null references players (id),
  added_by uuid not null references profiles (id),
  created_at timestamptz not null default now(),
  primary key (ride_id, player_id)
);
alter table ride_passengers enable row level security;

create or replace function offer_ride(p_event uuid, p_seats int, p_from text, p_departs timestamptz, p_direction text, p_note text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  rid uuid;
begin
  if not exists (select 1 from events where id = p_event and cancelled_at is null and can_see_team(team_id)) then raise exception 'Termin nicht gefunden.'; end if;
  if exists (select 1 from players where own_user_id = auth.uid() and guardian_user_id is not null) then
    raise exception 'Fahrten bieten Erwachsene an.';
  end if;
  insert into rides (event_id, driver_user_id, seats, from_text, departs_at, direction, note)
  values (p_event, auth.uid(), p_seats, nullif(trim(p_from), ''), p_departs, coalesce(p_direction, 'beide'), nullif(trim(p_note), ''))
  returning id into rid;
  return rid;
end $$;

create or replace function cancel_ride(p_ride uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update rides set cancelled_at = now() where id = p_ride and driver_user_id = auth.uid();
  if not found then raise exception 'Nur die Fahrerin/der Fahrer kann die Fahrt absagen.'; end if;
end $$;

create or replace function join_ride(p_ride uuid, p_player uuid, p_join boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  r rides;
begin
  select * into r from rides where id = p_ride and cancelled_at is null;
  if not found then raise exception 'Fahrt nicht gefunden.'; end if;
  if not is_player_owner(p_player) and r.driver_user_id <> auth.uid() then raise exception 'Keine Berechtigung.'; end if;
  if p_join then
    if (select count(*) from ride_passengers where ride_id = p_ride) >= r.seats then raise exception 'Leider sind alle Plätze belegt.'; end if;
    insert into ride_passengers (ride_id, player_id, added_by) values (p_ride, p_player, auth.uid()) on conflict do nothing;
  else
    delete from ride_passengers where ride_id = p_ride and player_id = p_player;
  end if;
end $$;

-- ───────────── 3. Trainingsplanung ─────────────
create table if not exists custom_drills (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references clubs (id),
  title text not null check (length(title) between 2 and 80),
  category text not null default 'sonstiges',
  minutes int check (minutes between 1 and 120),
  description text check (length(description) <= 1500),
  created_by uuid not null references profiles (id),
  created_at timestamptz not null default now()
);
alter table custom_drills enable row level security;

create table if not exists training_plans (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references teams (id),
  event_id uuid references events (id),
  title text not null check (length(title) between 2 and 120),
  focus text check (length(focus) <= 200),
  items jsonb not null default '[]'::jsonb,   -- [{ "exercise_id" | "drill_id", "title", "minutes", "note" }]
  shared_with_team boolean not null default true,
  created_by uuid not null references profiles (id),
  updated_at timestamptz not null default now()
);
create unique index if not exists training_plan_event on training_plans (event_id) where event_id is not null;
alter table training_plans enable row level security;

-- Bibliothek: Go4Pro-Übungen + eigene Übungen des Vereins
create or replace function drill_library(p_team uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when is_team_staff(p_team) or is_platform_admin() then jsonb_build_object(
    'exercises', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'title', title, 'category', category, 'emoji', emoji) order by category, title), '[]'::jsonb)
                    from exercises where active),
    'drills', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'title', d.title, 'category', d.category, 'minutes', d.minutes, 'description', d.description)
                 order by d.title), '[]'::jsonb)
                 from custom_drills d where d.club_id = (select club_id from teams where id = p_team))) end;
$$;

create or replace function save_drill(p_team uuid, p_title text, p_category text, p_minutes int, p_description text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  did uuid;
begin
  if not is_team_staff(p_team) then raise exception 'Keine Berechtigung.'; end if;
  insert into custom_drills (club_id, title, category, minutes, description, created_by)
  values ((select club_id from teams where id = p_team), trim(p_title), coalesce(nullif(trim(p_category), ''), 'sonstiges'), p_minutes, nullif(trim(p_description), ''), auth.uid())
  returning id into did;
  return did;
end $$;

create or replace function save_training_plan(p_team uuid, p_event uuid, p_title text, p_focus text, p_items jsonb, p_shared boolean) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  pid uuid;
begin
  if not is_team_staff(p_team) then raise exception 'Trainingspläne erstellen Trainer*innen des Teams.'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 40 then raise exception 'Ungültiger Plan.'; end if;
  if p_event is not null and not exists (select 1 from events where id = p_event and team_id = p_team) then raise exception 'Termin gehört nicht zum Team.'; end if;
  select id into pid from training_plans where p_event is not null and event_id = p_event;
  if pid is null then
    insert into training_plans (team_id, event_id, title, focus, items, shared_with_team, created_by)
    values (p_team, p_event, trim(p_title), nullif(trim(p_focus), ''), p_items, coalesce(p_shared, true), auth.uid()) returning id into pid;
  else
    update training_plans set title = trim(p_title), focus = nullif(trim(p_focus), ''), items = p_items, shared_with_team = coalesce(p_shared, true), updated_at = now()
     where id = pid;
  end if;
  return pid;
end $$;

-- Für Spieler*innen: der Plan des nächsten Trainings (wenn geteilt)
create or replace function next_training_plan(p_player uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when is_player_owner(p_player) then (
    select jsonb_build_object('title', tp.title, 'focus', tp.focus, 'items', tp.items, 'starts_at', e.starts_at, 'event_id', e.id)
      from training_plans tp join events e on e.id = tp.event_id
     where tp.shared_with_team and e.cancelled_at is null and e.starts_at > now() - interval '2 hours'
       and e.team_id in (select team_id from team_members where player_id = p_player and status = 'approved' and to_date is null)
     order by e.starts_at limit 1) end;
$$;

-- ───────────── 4. Trainer-Notizen ─────────────
create table if not exists player_notes (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references players (id),
  team_id uuid not null references teams (id),
  author_user_id uuid not null references profiles (id),
  visibility text not null default 'trainerteam' check (visibility in ('privat', 'trainerteam', 'eltern')),
  topic text not null default 'allgemein' check (topic in ('allgemein', 'stärke', 'entwicklung', 'gesundheit', 'verhalten', 'gespräch')),
  body text not null check (length(body) between 2 and 2000),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists player_notes_player on player_notes (player_id, created_at desc);
alter table player_notes enable row level security;

create or replace function add_player_note(p_player uuid, p_team uuid, p_body text, p_visibility text, p_topic text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  nid uuid;
begin
  if not is_team_staff(p_team) or not exists (select 1 from team_members where team_id = p_team and player_id = p_player and status = 'approved') then
    raise exception 'Notizen schreiben Trainer*innen des Teams.';
  end if;
  insert into player_notes (player_id, team_id, author_user_id, visibility, topic, body)
  values (p_player, p_team, auth.uid(), p_visibility, coalesce(p_topic, 'allgemein'), trim(p_body)) returning id into nid;
  return nid;
end $$;

create or replace function delete_player_note(p_note uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update player_notes set deleted_at = now() where id = p_note and author_user_id = auth.uid() and deleted_at is null;
  if not found then raise exception 'Nur eigene Notizen lassen sich löschen.'; end if;
end $$;

-- Sichtbar: eigene private, alle „trainerteam“ der eigenen Teams; Eltern/Kind sehen nur „eltern“
create or replace function player_notes_for(p_player uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'body', n.body, 'topic', n.topic, 'visibility', n.visibility, 'at', n.created_at,
                                               'author', (select display_name from profiles where id = n.author_user_id), 'mine', n.author_user_id = auth.uid())
                            order by n.created_at desc), '[]'::jsonb)
    from player_notes n
   where n.player_id = p_player and n.deleted_at is null
     and ((is_team_staff(n.team_id) and (n.visibility <> 'privat' or n.author_user_id = auth.uid()))
          or (n.visibility = 'eltern' and is_player_owner(p_player)));
$$;

-- ───────────── 5. Teamkasse und Beiträge ─────────────
create table if not exists team_cash (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references teams (id),
  kind text not null check (kind in ('einnahme', 'ausgabe')),
  title text not null check (length(title) between 2 and 120),
  amount_cents int not null check (amount_cents > 0 and amount_cents <= 10000000),
  booked_on date not null default current_date,
  fee_due_id uuid,
  created_by uuid not null references profiles (id),
  created_at timestamptz not null default now(),
  cancelled_at timestamptz
);
alter table team_cash enable row level security;

create table if not exists team_fees (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references teams (id),
  title text not null check (length(title) between 2 and 120),
  amount_cents int not null check (amount_cents > 0 and amount_cents <= 100000),
  due_on date,
  created_by uuid not null references profiles (id),
  created_at timestamptz not null default now()
);
alter table team_fees enable row level security;

create table if not exists fee_dues (
  id uuid primary key default gen_random_uuid(),
  fee_id uuid not null references team_fees (id),
  player_id uuid not null references players (id),
  paid_at timestamptz,
  marked_by uuid references profiles (id),
  parent_says_paid_at timestamptz,
  unique (fee_id, player_id)
);
alter table fee_dues enable row level security;

create or replace function add_cash_entry(p_team uuid, p_kind text, p_title text, p_cents int, p_on date) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  cid uuid;
begin
  if not is_team_staff(p_team) then raise exception 'Die Teamkasse führen Trainer*innen des Teams.'; end if;
  insert into team_cash (team_id, kind, title, amount_cents, booked_on, created_by)
  values (p_team, p_kind, trim(p_title), p_cents, coalesce(p_on, go_today()), auth.uid()) returning id into cid;
  return cid;
end $$;

create or replace function cancel_cash_entry(p_entry uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update team_cash set cancelled_at = now() where id = p_entry and cancelled_at is null and is_team_staff(team_id);
  if not found then raise exception 'Buchung nicht gefunden.'; end if;
end $$;

-- Beitrag für alle aktuellen Spieler*innen anlegen
create or replace function create_fee(p_team uuid, p_title text, p_cents int, p_due date) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  fid uuid;
begin
  if not is_team_staff(p_team) then raise exception 'Beiträge legen Trainer*innen des Teams an.'; end if;
  insert into team_fees (team_id, title, amount_cents, due_on, created_by) values (p_team, trim(p_title), p_cents, p_due, auth.uid()) returning id into fid;
  insert into fee_dues (fee_id, player_id)
  select fid, player_id from team_members where team_id = p_team and status = 'approved' and to_date is null;
  return fid;
end $$;

-- Als bezahlt markieren (Trainer*in) → Einnahme in der Kasse; Eltern melden „überwiesen“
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
  elsif is_player_owner(d.player_id) then
    update fee_dues set parent_says_paid_at = case when p_paid then now() end where id = p_due;
  else
    raise exception 'Keine Berechtigung.';
  end if;
end $$;

create or replace function team_cashbook(p_team uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when is_team_staff(p_team) or is_platform_admin() then jsonb_build_object(
    'balance_cents', (select coalesce(sum(case when kind = 'einnahme' then amount_cents else -amount_cents end), 0) from team_cash where team_id = p_team and cancelled_at is null),
    'entries', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'title', title, 'cents', amount_cents, 'on', booked_on) order by booked_on desc, created_at desc), '[]'::jsonb)
                  from (select * from team_cash where team_id = p_team and cancelled_at is null order by booked_on desc, created_at desc limit 100) x),
    'fees', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'title', f.title, 'cents', f.amount_cents, 'due_on', f.due_on,
               'dues', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'player', p.nickname, 'paid', d.paid_at is not null,
                          'parent_says_paid', d.parent_says_paid_at is not null) order by p.nickname), '[]'::jsonb)
                          from fee_dues d join players p on p.id = d.player_id where d.fee_id = f.id)) order by f.created_at desc), '[]'::jsonb)
               from team_fees f where f.team_id = p_team)) end;
$$;

-- Offene Beiträge der eigenen Kinder
create or replace function my_fees(p_player uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when is_player_owner(p_player) then coalesce(jsonb_agg(jsonb_build_object(
           'id', d.id, 'title', f.title, 'cents', f.amount_cents, 'due_on', f.due_on, 'paid', d.paid_at is not null,
           'parent_says_paid', d.parent_says_paid_at is not null, 'team', (select c.name || ' ' || t.name from teams t join clubs c on c.id = t.club_id where t.id = f.team_id))
           order by d.paid_at is not null, f.due_on nulls last), '[]'::jsonb) end
    from fee_dues d join team_fees f on f.id = d.fee_id where d.player_id = p_player;
$$;

-- ───────────── Rechte ─────────────
revoke truncate, trigger, references on events, event_responses, rides, ride_passengers, custom_drills, training_plans, player_notes, team_cash, team_fees, fee_dues
  from anon, authenticated;
revoke execute on function save_event(uuid, uuid, text, text, timestamptz, timestamptz, timestamptz, text, text, text), cancel_event(uuid, boolean),
  my_events(uuid, int, int), respond_event(uuid, uuid, text, text), set_attendance(uuid, uuid, boolean), event_detail(uuid), sync_match_events(uuid),
  offer_ride(uuid, int, text, timestamptz, text, text), cancel_ride(uuid), join_ride(uuid, uuid, boolean), drill_library(uuid),
  save_drill(uuid, text, text, int, text), save_training_plan(uuid, uuid, text, text, jsonb, boolean), next_training_plan(uuid),
  add_player_note(uuid, uuid, text, text, text), delete_player_note(uuid), player_notes_for(uuid), add_cash_entry(uuid, text, text, int, date),
  cancel_cash_entry(uuid), create_fee(uuid, text, int, date), mark_fee_paid(uuid, boolean), team_cashbook(uuid), my_fees(uuid) from public, anon;
grant execute on function save_event(uuid, uuid, text, text, timestamptz, timestamptz, timestamptz, text, text, text), cancel_event(uuid, boolean),
  my_events(uuid, int, int), respond_event(uuid, uuid, text, text), set_attendance(uuid, uuid, boolean), event_detail(uuid), sync_match_events(uuid),
  offer_ride(uuid, int, text, timestamptz, text, text), cancel_ride(uuid), join_ride(uuid, uuid, boolean), drill_library(uuid),
  save_drill(uuid, text, text, int, text), save_training_plan(uuid, uuid, text, text, jsonb, boolean), next_training_plan(uuid),
  add_player_note(uuid, uuid, text, text, text), delete_player_note(uuid), player_notes_for(uuid), add_cash_entry(uuid, text, text, int, date),
  cancel_cash_entry(uuid), create_fee(uuid, text, int, date), mark_fee_paid(uuid, boolean), team_cashbook(uuid), my_fees(uuid) to authenticated;
