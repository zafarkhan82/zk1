-- Helles Redesign: Team-Kanal (nur Trainer/Verein schreiben), „Karte stieg auf …“ mit „Stark“, gemeinsamer Team-Weg

create table if not exists card_rises (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references players(id) on delete cascade,
  tier text not null,
  overall int not null,
  created_at timestamptz not null default now()
);
create index if not exists card_rises_player on card_rises (player_id, created_at desc);
alter table card_rises enable row level security;

create table if not exists cheers (
  rise_id uuid not null references card_rises(id) on delete cascade,
  voter_key uuid not null,
  voter_user_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (rise_id, voter_key)
);
alter table cheers enable row level security;

-- Aufstieg festhalten, wenn player_rating eine neue höchste Stufe sieht
create or replace function player_rating(p_player uuid) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  now_ jsonb;
  best text;
begin
  if not (is_player_owner(p_player) or is_trainer_of(p_player) or is_platform_admin()) then
    raise exception 'Keine Berechtigung.';
  end if;
  now_ := rating_breakdown(p_player);
  select best_tier into best from players where id = p_player;
  if tier_rank(now_ ->> 'tier') > tier_rank(best) then
    update players set best_tier = now_ ->> 'tier' where id = p_player;
    if best is not null then
      insert into card_rises (player_id, tier, overall) values (p_player, now_ ->> 'tier', (now_ ->> 'overall')::int);
    end if;
    best := now_ ->> 'tier';
  end if;
  return now_ || jsonb_build_object(
    'overall_week_ago', (rating_breakdown(p_player, now() - interval '7 days') ->> 'overall')::int,
    'attributes_month_ago', rating_breakdown(p_player, now() - interval '30 days') -> 'attributes',
    'best_tier', best,
    'go4pro_id', 'G4P-' || (select code from players where id = p_player));
end $$;

-- Wer im Team ist (Kind, Eltern) und mit welchem Kind er reagiert
create or replace function team_voter(p_team uuid, p_player uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select case
    when p_player is not null and is_player_owner(p_player) and exists (
      select 1 from team_members m where m.team_id = p_team and m.player_id = p_player and m.status = 'approved' and m.to_date is null)
      then p_player
    when is_team_staff(p_team) then auth.uid()
  end
$$;

create or replace function team_channel(p_team uuid, p_player uuid default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me uuid;
  members int;
  mins int;
  week int;
  goal int;
begin
  if not can_see_team(p_team) then raise exception 'Nur für Mitglieder des Teams.'; end if;
  me := team_voter(p_team, p_player);
  select count(*) into members from team_members where team_id = p_team and status = 'approved' and to_date is null;
  select coalesce(sum(coalesce((x.content ->> 'minutes')::int, 10)), 0),
         coalesce(sum(coalesce((x.content ->> 'minutes')::int, 10)) filter (where e.created_at > now() - interval '7 days'), 0)
    into mins, week
    from exercise_entries e
    join team_members m on m.player_id = e.player_id and m.team_id = p_team and m.status = 'approved' and m.to_date is null
    left join exercises x on x.id = e.exercise_id
   where e.status <> 'rejected' and e.created_at > now() - interval '28 days';
  goal := greatest(500, ceil(members * 60 / 100.0)::int * 100);
  return jsonb_build_object(
    'team', (select jsonb_build_object('name', c.name || ' ' || t.name, 'members', members,
              'trainer', (select coalesce(p.display_name, 'Trainer*in') from team_staff s join profiles p on p.id = s.user_id
                           where s.team_id = t.id and s.status = 'approved' order by s.from_date limit 1))
               from teams t join clubs c on c.id = t.club_id where t.id = p_team),
    'way', jsonb_build_object('minutes', mins, 'week', week, 'goal', goal),
    'posts', coalesce((select jsonb_agg(x order by x.pinned desc, x.at desc) from (
        select n.id, n.title, n.body, coalesce(n.author_label, 'Verein') author, n.pinned, n.published_at at, n.team_id is not null as team_only
          from news n join teams t on t.id = p_team
         where (n.team_id = p_team or (n.team_id is null and n.club_id = t.club_id))
           and n.archived_at is null and n.published_at <= now() and (n.expires_at is null or n.expires_at > now())
         order by n.pinned desc, n.published_at desc limit 3) x), '[]'::jsonb),
    'rises', coalesce((select jsonb_agg(x order by x.at desc) from (
        select r.id, p.nickname, r.tier, r.overall, r.created_at at, is_player_owner(p.id) mine,
               (select count(*) from cheers c where c.rise_id = r.id) cheers,
               exists (select 1 from cheers c where c.rise_id = r.id and c.voter_key = me) cheered
          from card_rises r
          join team_members m on m.player_id = r.player_id and m.team_id = p_team and m.status = 'approved' and m.to_date is null
          join players p on p.id = r.player_id and p.anonymized_at is null
         where r.created_at > now() - interval '14 days'
         order by r.created_at desc limit 6) x), '[]'::jsonb),
    'can_cheer', me is not null);
end $$;

-- „Stark“ geben (einmal je Person/Kind und Aufstieg; nicht für die eigene Karte)
create or replace function cheer_rise(p_rise uuid, p_player uuid default null) returns int
language plpgsql security definer set search_path = public as $$
declare
  r card_rises;
  t uuid;
  me uuid;
begin
  select * into r from card_rises where id = p_rise;
  if r.id is null then raise exception 'Nicht gefunden.'; end if;
  select m.team_id into t from team_members m where m.player_id = r.player_id and m.status = 'approved' and m.to_date is null
   and (team_voter(m.team_id, p_player) is not null) limit 1;
  if t is null then raise exception 'Nur dein Team kann „Stark“ geben.'; end if;
  me := team_voter(t, p_player);
  if me = r.player_id then raise exception 'Für die eigene Karte geht das nicht.'; end if;
  insert into cheers (rise_id, voter_key, voter_user_id) values (p_rise, me, auth.uid()) on conflict do nothing;
  return (select count(*) from cheers where rise_id = p_rise);
end $$;

revoke execute on function team_channel(uuid, uuid), cheer_rise(uuid, uuid), team_voter(uuid, uuid) from public, anon;
grant execute on function team_channel(uuid, uuid), cheer_rise(uuid, uuid) to authenticated;

-- Demo: Mitspieler*innen trainieren auch, zwei Karten sind gestiegen
create or replace function demo_seed_redesign(our_team uuid, u_trainer uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  our_club uuid;
  season text;
  r record;
  i int := 0;
begin
  select club_id, t.season into our_club, season from teams t where id = our_team;
  if our_club is null then return; end if;
  for r in select m.player_id, m.jersey_number from team_members m join players p on p.id = m.player_id
            where m.team_id = our_team and m.status = 'approved' and p.own_user_id is null order by m.jersey_number loop
    i := i + 1;
    insert into exercise_entries (player_id, exercise_id, club_id, team_id, level, achieved, status, player_confirmed_at, created_by, created_at, season, age_group)
    select r.player_id, x.id, our_club, our_team, (array['bronze','silber','gold'])[1 + (g % 3)]::level, true, 'confirmed',
           now() - ((g * 3 + i) % 26 || ' days')::interval, u_trainer, now() - ((g * 3 + i) % 26 || ' days')::interval, season, 'D'
      from generate_series(1, 3 + i % 5) g
      join lateral (select id from exercises where active order by md5(id || r.player_id::text || g) limit 1) x on true;
    if i in (2, 5) then
      insert into card_rises (id, player_id, tier, overall, created_at)
      values (demo_id('rise:' || i), r.player_id, case when i = 2 then 'gold' else 'silber' end, case when i = 2 then 61 else 55 end,
              now() - (case when i = 2 then interval '5 hours' else interval '2 days' end));
      insert into cheers (rise_id, voter_key, voter_user_id)
      select demo_id('rise:' || i), m.player_id, u_trainer from team_members m
       where m.team_id = our_team and m.player_id <> r.player_id and m.status = 'approved' order by m.jersey_number limit (case when i = 2 then 4 else 2 end);
    end if;
  end loop;
end $$;
drop function if exists demo_seed_redesign();
revoke execute on function demo_seed_redesign(uuid, uuid) from public, anon, authenticated;
