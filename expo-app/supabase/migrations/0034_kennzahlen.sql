-- Go4Pro 0034: Kennzahlen (Admin, Sponsoren) und Fehlerprotokoll der App.

-- ───────────── Fehlerprotokoll ─────────────
create table if not exists client_errors (
  id bigint generated always as identity primary key,
  user_id uuid,
  message text not null,
  stack text,
  path text,
  user_agent text,
  created_at timestamptz not null default now()
);
alter table client_errors enable row level security;
revoke truncate, trigger, references on client_errors from anon, authenticated;

create or replace function log_client_error(p_message text, p_stack text default null, p_path text default null, p_ua text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  -- gleiche Meldung höchstens alle 10 Minuten, insgesamt höchstens 500 pro Stunde
  if exists (select 1 from client_errors where message = left(p_message, 500) and created_at > now() - interval '10 minutes') then return; end if;
  if (select count(*) from client_errors where created_at > now() - interval '1 hour') >= 500 then return; end if;
  insert into client_errors (user_id, message, stack, path, user_agent)
  values (auth.uid(), left(coalesce(p_message, '?'), 500), left(p_stack, 2000), left(p_path, 200), left(p_ua, 300));
end $$;
revoke execute on function log_client_error(text, text, text, text) from public;
grant execute on function log_client_error(text, text, text, text) to anon, authenticated;

-- ───────────── Reichweite eines Teams (für Sponsoren) ─────────────
create or replace function team_reach(p_team uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'players', (select count(*) from team_members m where m.team_id = p_team and m.status = 'approved' and m.to_date is null),
    'families', (select count(distinct coalesce(p.guardian_user_id, p.own_user_id)) from team_members m join players p on p.id = m.player_id
                  where m.team_id = p_team and m.status = 'approved' and m.to_date is null),
    'ratings_30d', (select count(*) from ratings r join encounters e on e.id = r.encounter_id
                     where (e.team_id = p_team or e.opponent_team_id = p_team) and r.created_at > now() - interval '30 days'),
    'active_30d', (select count(distinct r.rater_user_id) from ratings r join encounters e on e.id = r.encounter_id
                    where (e.team_id = p_team or e.opponent_team_id = p_team) and r.created_at > now() - interval '30 days'));
$$;
revoke execute on function team_reach(uuid) from public, anon, authenticated;

create or replace function sponsor_board() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', l.id, 'kind', l.kind, 'title', l.title, 'pitch', l.pitch, 'needs', l.needs, 'amount', l.amount_wanted, 'at', l.created_at,
    'name', case when l.kind = 'team' then (select c.name || ' ' || t.name from teams t join clubs c on c.id = t.club_id where t.id = l.team_id)
                 else (select case when u_class(p.birth_year) >= 14 then p.nickname else left(p.nickname, 1) || '.' end from players p where p.id = l.player_id) end,
    'detail', case when l.kind = 'team' then (select t.league from teams t where t.id = l.team_id)
                   else (select case when u_class(p.birth_year) >= 14 then c.name end from players p left join teams t on t.id = active_team_of(p.id) left join clubs c on c.id = t.club_id where p.id = l.player_id) end,
    'avatar', case when l.kind = 'spieler' then (select case when p.public_consent_at is not null then p.avatar end from players p where p.id = l.player_id) end,
    'rating', case when l.kind = 'spieler' then (rating_breakdown(l.player_id) ->> 'overall')::int else team_rating_avg(l.team_id) end,
    'offers', (select count(*) from sponsor_offers o where o.listing_id = l.id),
    'mine', l.created_by = auth.uid(),
    'reach', case when l.kind = 'team' then team_reach(l.team_id) end,
    'offered', exists (select 1 from sponsor_offers o join partners pa on pa.id = o.partner_id
                        where o.listing_id = l.id and pa.owner_user_id = auth.uid() and o.status = 'offen')) order by l.created_at desc), '[]'::jsonb)
    from sponsor_listings l
   where l.status = 'aktiv' and auth.uid() is not null
     and (l.created_by = auth.uid() or is_platform_admin()
          or exists (select 1 from partners where owner_user_id = auth.uid() and status = 'approved'));
$$;

-- ───────────── Kennzahlen für Go4Pro-Admins ─────────────
create or replace function admin_kpis() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  res jsonb;
begin
  if not is_platform_admin() then raise exception 'Nur für Go4Pro-Admins.'; end if;
  with
  enc7 as (select id from encounters where occurred_on > go_today() - 7),
  part as (select e.id enc, pa.player_id from enc7 e, lateral encounter_participants(e.id) pa),
  rated as (select distinct encounter_id, rater_player_id from ratings where encounter_id in (select id from enc7) and rater_player_id is not null),
  w4 as (select distinct rater_user_id u from ratings where created_at between now() - interval '35 days' and now() - interval '28 days'),
  w0 as (select distinct rater_user_id u from ratings where created_at > now() - interval '7 days')
  select jsonb_build_object(
    'users', (select count(*) from profiles),
    'users_new_7d', (select count(*) from profiles where created_at > now() - interval '7 days'),
    'players', (select count(*) from players where anonymized_at is null),
    'teams', (select count(*) from teams where active),
    'clubs', (select count(*) from clubs where status = 'approved' and active),
    'active_raters_7d', (select count(*) from w0),
    'active_raters_30d', (select count(distinct rater_user_id) from ratings where created_at > now() - interval '30 days'),
    'ratings_7d', (select count(*) from ratings where created_at > now() - interval '7 days'),
    'rating_rate_7d', (select case when count(*) = 0 then null else round(100.0 * (select count(*) from rated) / count(*)) end from part),
    'retention_4w', (select case when count(*) = 0 then null else round(100.0 * count(*) filter (where u in (select u from w0)) / count(*)) end from w4),
    'per_day', (select coalesce(jsonb_agg(jsonb_build_object('day', d::date, 'ratings',
                   (select count(*) from ratings where (created_at at time zone 'Europe/Berlin')::date = d::date)) order by d), '[]'::jsonb)
                  from generate_series(go_today() - 13, go_today(), interval '1 day') d),
    'points_30d', (select coalesce(sum(amount) filter (where amount > 0), 0) from points_ledger where created_at > now() - interval '30 days'),
    'redeemed_30d', (select count(*) from redemptions where created_at > now() - interval '30 days'),
    'used_30d', (select count(*) from redemptions where used_at > now() - interval '30 days'),
    'partners', (select count(*) from partners where status = 'approved'),
    'partners_pending', (select count(*) from partners where status = 'pending'),
    'listings', (select count(*) from sponsor_listings where status = 'aktiv'),
    'offers_30d', (select count(*) from sponsor_offers where created_at > now() - interval '30 days'),
    'push_devices', (select count(*) from push_subscriptions),
    'reported_open', (select count(*) from ratings where reported_at is not null and hidden_at is null),
    'errors_7d', (select count(*) from client_errors where created_at > now() - interval '7 days'),
    'last_errors', (select coalesce(jsonb_agg(jsonb_build_object('at', created_at, 'message', message, 'path', path) order by created_at desc), '[]'::jsonb)
                      from (select * from client_errors order by created_at desc limit 8) x)
  ) into res;
  return res;
end $$;
revoke execute on function admin_kpis() from public, anon;
grant execute on function admin_kpis() to authenticated;

-- Fehlermeldungen nach 90 Tagen löschen
select cron.unschedule(jobid) from cron.job where jobname = 'go4pro-clean-errors';
select cron.schedule('go4pro-clean-errors', '43 3 * * *', $$delete from public.client_errors where created_at < now() - interval '90 days'$$);
