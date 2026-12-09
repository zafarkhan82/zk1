-- Helles Redesign: „Deine Stufe kann nicht fallen – nur steigen“ und „Nur du gegen dich“ (Vergleich mit vor 30 Tagen)

alter table players add column if not exists best_tier text;

create or replace function tier_rank(p_tier text) returns int
language sql immutable as $$
  select coalesce(array_position(array['weiss','bronze','silber','gold','platin','diamant'], p_tier), 0)
$$;

-- player_rating merkt sich die höchste erreichte Stufe (darum nicht mehr STABLE)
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
    best := now_ ->> 'tier';
  end if;
  return now_ || jsonb_build_object(
    'overall_week_ago', (rating_breakdown(p_player, now() - interval '7 days') ->> 'overall')::int,
    'attributes_month_ago', rating_breakdown(p_player, now() - interval '30 days') -> 'attributes',
    'best_tier', best,
    'go4pro_id', 'G4P-' || (select code from players where id = p_player));
end $$;

-- Bestand: höchste Stufe der letzten 12 Wochen übernehmen
update players p set best_tier = s.tier
from (
  select pl.id, (array_agg(t order by tier_rank(t) desc))[1] as tier
  from players pl
  cross join lateral (
    select rating_breakdown(pl.id, now() - make_interval(days => w * 7)) ->> 'tier' as t from generate_series(0, 12) w
  ) x
  where pl.anonymized_at is null
  group by pl.id
) s
where p.id = s.id and tier_rank(s.tier) > tier_rank(p.best_tier);
