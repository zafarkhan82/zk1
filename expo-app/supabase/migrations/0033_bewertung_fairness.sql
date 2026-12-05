-- Go4Pro 0033: Fairness bei Bewertungen.
--   Gewicht je Bewertung in der Gesamtwertung: Trainer*in 2, sonst 1 –
--   halbiert, wenn sie mehr als 2 Sterne vom Durchschnitt der anderen Bewertungen derselben Begegnung abweicht (Ausreißer, Rache, Gefälligkeit),
--   halbiert, wenn sich zwei Spieler*innen in 3 oder mehr Begegnungen gegenseitig mit 5,5+ Sternen bewertet haben (Absprache).
--   Trainer*innen sehen Auffälligkeiten (Häufung schlechter Bewertungen, auffällige Bewerter*innen).

create or replace function rating_weights(p_player uuid, p_at timestamptz default now())
returns table (rating_id uuid, stars numeric, weight numeric, outlier boolean, mutual boolean)
language sql stable security definer set search_path = public as $$
  with rs as (
    select rt.* from ratings rt
     where rt.rated_player_id = p_player and rt.hidden_at is null
       and rt.created_at > p_at - interval '180 days' and rt.created_at <= p_at
  ),
  others as (
    select r1.id, (select avg(r2.avg_stars) from rs r2 where r2.encounter_id = r1.encounter_id and r2.id <> r1.id) as other_avg,
                  (select count(*) from rs r2 where r2.encounter_id = r1.encounter_id and r2.id <> r1.id) as other_n
      from rs r1
  ),
  mutual as (
    select r1.rater_player_id as buddy
      from rs r1
      join ratings back on back.rater_player_id = p_player and back.rated_player_id = r1.rater_player_id
                       and back.encounter_id = r1.encounter_id and back.avg_stars >= 5.5
     where r1.rater_player_id is not null and r1.avg_stars >= 5.5
     group by r1.rater_player_id having count(*) >= 3
  )
  select rs.id, rs.avg_stars,
         (case rs.rater_role when 'trainer' then 2 else 1 end)
         * (case when o.other_n >= 2 and abs(rs.avg_stars - o.other_avg) > 2 then 0.5 else 1 end)
         * (case when rs.rater_player_id in (select buddy from mutual) then 0.5 else 1 end),
         o.other_n >= 2 and abs(rs.avg_stars - o.other_avg) > 2,
         rs.rater_player_id in (select buddy from mutual)
    from rs join others o on o.id = rs.id;
$$;
revoke execute on function rating_weights(uuid, timestamptz) from public, anon, authenticated;

create or replace function public.rating_breakdown(p_player uuid, p_at timestamp with time zone DEFAULT now())
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  pl players;
  grp text;
  gk boolean;
  r record;
  attrs jsonb := '{}'::jsonb;
  skill_sum numeric := 0;
  skill_w numeric := 0;
  skill numeric := 0;
  act numeric;
  vol numeric;
  trn numeric;
  peer numeric;
  rat numeric;
  mat numeric;
  w_skill numeric := 0.40;
  total numeric;
  ovr int;
begin
  select * into pl from players where id = p_player;
  if not found then return null; end if;
  grp := coalesce((select t.age_group from teams t where t.id = active_team_of(p_player)), age_group(pl.birth_year), 'A');
  gk := pl.preferred_position = 'Tor';

  for r in
    with ex as (
      select e.id, e.category from exercises e
       where e.active and group_index(e.min_group) <= group_index(grp) and (e.category <> 'torwart' or gk)
    ), best as (
      select ex.id, ex.category,
             coalesce(max(case when en.id is null then 0 else
                          (case en.level when 'bronze' then 1 when 'silber' then 2 else 3 end)
                          * (case when en.achieved then 1 else 0.4 end)
                          * (case when en.status = 'confirmed' then 1 else 0.7 end) end) / 3.0, 0) as s
        from ex
        left join exercise_entries en on en.exercise_id = ex.id and en.player_id = p_player
              and en.status <> 'rejected' and en.created_at <= p_at
       group by ex.id, ex.category
    ), ranked as (
      select best.*, row_number() over (partition by category order by s desc) as rn from best
    )
    select category, 0.7 * avg(s) filter (where rn <= 3) + 0.3 * avg(s) as c
      from ranked group by category
  loop
    attrs := attrs || jsonb_build_object(r.category, round(35 + 44 * power(r.c, 0.8)));
    skill_sum := skill_sum + r.c * (case when r.category = 'torwart' then 2 else 1 end);
    skill_w := skill_w + (case when r.category = 'torwart' then 2 else 1 end);
  end loop;
  if skill_w > 0 then skill := skill_sum / skill_w; end if;

  select count(distinct date_trunc('week', x.at)) / 8.0 into act from (
    select created_at as at from exercise_entries where player_id = p_player and status <> 'rejected'
       and created_at > p_at - interval '56 days' and created_at <= p_at
    union all
    select created_at from diary_entries where player_id = p_player
       and created_at > p_at - interval '56 days' and created_at <= p_at) x;

  select least(1, count(*) / 40.0) into vol from exercise_entries
   where player_id = p_player and status = 'confirmed' and created_at > p_at - interval '90 days' and created_at <= p_at;

  -- Bewertungen von Trainer*innen, Mitspieler*innen und Gegnern (1–6 Sterne), letzte 180 Tage.
  -- Trainer*innen zählen doppelt, Gegner*innen einfach, Mitspieler*innen einfach.
  -- Fairness: Ausreißer und gegenseitiges Hochbewerten zählen nur halb (rating_weight).
  select (sum(w.stars * w.weight) / nullif(sum(w.weight), 0) - 1) / 5
    into rat from rating_weights(p_player, p_at) w;

  select case when count(*) = 0 then null
              else avg(least(minutes, 60) / 60.0) * 0.6 + least(1, sum(goals + assists)::numeric / count(*)) * 0.4 end
    into mat from match_appearances
   where player_id = p_player and status = 'confirmed' and created_at > p_at - interval '180 days' and created_at <= p_at;

  if rat is null then w_skill := w_skill + 0.30; end if;
  if mat is null then w_skill := w_skill + 0.10; end if;
  total := w_skill * skill + 0.10 * act + 0.10 * vol + 0.30 * coalesce(rat, 0) + 0.10 * coalesce(mat, 0);
  ovr := greatest(35, least(79, round(35 + 44 * total)::int));

  return jsonb_build_object(
    'overall', ovr,
    'tier', rating_tier(ovr),
    'attributes', attrs,
    'components', jsonb_build_object(
      'skill', round(skill * 100), 'activity', round(act * 100), 'volume', round(vol * 100),
      'rating', case when rat is null then null else round(rat * 100) end,
      'match', case when mat is null then null else round(mat * 100) end),
    'age_group', grp);
end $function$

;

-- Auffälligkeiten für Trainer*innen (eigene Teams, letzte 14 Tage)
create or replace function rating_alerts() returns jsonb
language sql stable security definer set search_path = public as $$
  with my_players as (
    select distinct m.player_id from team_members m
     where m.status = 'approved' and m.to_date is null and (is_team_staff(m.team_id) or is_platform_admin())
  ),
  recent as (
    select r.* from ratings r where r.created_at > now() - interval '14 days' and r.hidden_at is null
  ),
  low_for as (
    select p.nickname, count(*) n, round(avg(r.avg_stars), 1) avg_
      from recent r join players p on p.id = r.rated_player_id
     where r.rated_player_id in (select player_id from my_players) and r.avg_stars <= 2
     group by p.nickname having count(*) >= 3
  ),
  harsh as (
    select coalesce((select nickname from players where id = r.rater_player_id), (select display_name from profiles where id = r.rater_user_id)) as rater,
           r.rater_role, count(*) n, round(avg(r.avg_stars), 1) avg_
      from recent r
     where r.rated_player_id in (select player_id from my_players)
     group by 1, 2 having count(*) >= 4 and avg(r.avg_stars) <= 2.5
  )
  select jsonb_build_object(
    'low', (select coalesce(jsonb_agg(jsonb_build_object('player', nickname, 'count', n, 'avg', avg_)), '[]'::jsonb) from low_for),
    'harsh', (select coalesce(jsonb_agg(jsonb_build_object('rater', rater, 'role', rater_role, 'count', n, 'avg', avg_)), '[]'::jsonb) from harsh));
$$;
revoke execute on function rating_alerts() from public, anon;
grant execute on function rating_alerts() to authenticated;
