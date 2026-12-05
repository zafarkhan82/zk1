-- Helles Redesign: Selbstcheck vs. Trainer-Sicht und „Dein Team sagt“ (nur positiv, ab 3 Stimmen, ohne Namen)

alter table feedback_phrases add column if not exists short text;
update feedback_phrases set short = v.s from (values
  ('lob_pass','Starke Pässe'), ('lob_kampf','Kämpferherz'), ('lob_team','Teamgeist'), ('lob_fair','Fair Play'),
  ('lob_dribbling','Starkes Dribbling'), ('lob_ueberblick','Gutes Auge'), ('lob_tor','Torgefahr'), ('lob_abwehr','Zweikampfstark'),
  ('lob_ruhe','Ruhe am Ball'), ('lob_anfeuern','Mitreißer'), ('lob_tempo','Tempo'), ('lob_mut','Mut'),
  ('lob_hilfe','Hilfsbereit'), ('lob_torwart','Starke Paraden')
) as v(c, s) where code = v.c;

create table if not exists self_checks (
  player_id uuid not null references players(id) on delete cascade,
  month date not null,
  scores jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (player_id, month)
);
alter table self_checks enable row level security;

-- Selbstcheck speichern: ein Eintrag pro Monat, Werte 1–6 in den sechs Bewertungs-Kategorien
create or replace function save_self_check(p_player uuid, p_scores jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  k text;
  v int;
  clean jsonb := '{}'::jsonb;
begin
  if not is_player_owner(p_player) then raise exception 'Keine Berechtigung.'; end if;
  for k, v in select key, (value #>> '{}')::int from jsonb_each(coalesce(p_scores, '{}'::jsonb)) loop
    if k not in ('technik','spielverstaendnis','athletik','einsatz','fairplay','teamgeist') then continue; end if;
    if v < 1 or v > 6 then raise exception 'Werte von 1 bis 6.'; end if;
    clean := clean || jsonb_build_object(k, v);
  end loop;
  if clean = '{}'::jsonb then raise exception 'Bitte mindestens eine Kategorie einschätzen.'; end if;
  insert into self_checks (player_id, month, scores)
  values (p_player, date_trunc('month', go_today())::date, clean)
  on conflict (player_id, month) do update set scores = self_checks.scores || excluded.scores, updated_at = now();
end $$;

-- Zwei Sichten + Lob vom Team. Trainer-Sicht: Schnitt der Trainer-Bewertungen der letzten 30 Tage.
create or replace function two_views(p_player uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me jsonb;
  tr jsonb;
  props jsonb;
  voters int;
begin
  if not (is_player_owner(p_player) or is_trainer_of(p_player) or is_platform_admin()) then
    raise exception 'Keine Berechtigung.';
  end if;
  select scores into me from self_checks where player_id = p_player and month = date_trunc('month', go_today())::date;
  select case when count(*) = 0 then null else jsonb_strip_nulls(jsonb_build_object(
      'technik', round(avg(technik) * 2) / 2, 'spielverstaendnis', round(avg(spielverstaendnis) * 2) / 2,
      'athletik', round(avg(athletik) * 2) / 2, 'einsatz', round(avg(einsatz) * 2) / 2,
      'fairplay', round(avg(fairplay) * 2) / 2, 'teamgeist', round(avg(teamgeist) * 2) / 2)) end
    into tr
    from ratings where rated_player_id = p_player and rater_role = 'trainer' and hidden_at is null
     and created_at > now() - interval '30 days';
  select count(distinct coalesce(rater_player_id, rater_user_id)) into voters
    from ratings where rated_player_id = p_player and rater_role <> 'trainer' and hidden_at is null and praise_code is not null
     and created_at > now() - interval '30 days';
  select coalesce(jsonb_agg(jsonb_build_object('label', label, 'n', n) order by n desc, label), '[]'::jsonb) into props
    from (select coalesce(f.short, f.text) label, count(*) n
            from ratings r join feedback_phrases f on f.code = r.praise_code
           where r.rated_player_id = p_player and r.hidden_at is null and r.created_at > now() - interval '30 days'
           group by 1 having count(*) >= 3) x;
  return jsonb_build_object('month', to_char(go_today(), 'MM'), 'self', me, 'trainer', tr, 'props', props, 'voters', voters);
end $$;

revoke execute on function save_self_check(uuid, jsonb), two_views(uuid) from public, anon;
grant execute on function save_self_check(uuid, jsonb), two_views(uuid) to authenticated;
