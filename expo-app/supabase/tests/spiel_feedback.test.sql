-- Tests Spiel-Feedback: Validierung (Limits, keine Selbstwahl, ein Feedback pro Spieler/Spiel, Frist) und Rollenrechte.
-- Läuft in einer Transaktion und wird am Ende zurückgerollt. Braucht die Demo-Daten (demo_reset()).
-- Ausführen: psql … -f supabase/tests/spiel_feedback.test.sql   → am Ende steht „ALLE TESTS OK“, sonst bricht es mit dem Fehler ab.
begin;

create temp table t_ctx (k text primary key, v text) on commit drop;
grant all on t_ctx to authenticated, anon;

create or replace function pg_temp.as_user(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_uid::text, ''), true);
  perform set_config('request.jwt.claims', case when p_uid is null then '{"role":"anon"}' else json_build_object('sub', p_uid, 'role', 'authenticated')::text end, true);
  execute case when p_uid is null then 'set local role anon' else 'set local role authenticated' end;
end $$;

create or replace function pg_temp.expect_error(p_sql text, p_fragment text, p_name text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    if position(p_fragment in sqlerrm) = 0 then raise exception 'TEST % – falscher Fehler: %', p_name, sqlerrm; end if;
    raise notice 'ok: %', p_name;
    return;
  end;
  raise exception 'TEST % – erwarteter Fehler „%“ blieb aus', p_name, p_fragment;
end $$;

-- Kontext: D1, Trainer, Leo (eigenes Login), zwei Tester*innen, eine fremde Familie
insert into t_ctx values
  ('team', demo_id('team:5')::text),
  ('trainer', demo_id('u:trainer')::text),
  ('leo', demo_id('p:leo')::text),
  ('kind', demo_id('u:kind')::text),
  ('mate1', demo_id('p:5:1')::text),
  ('mate2', demo_id('p:5:2')::text),
  ('mate3', demo_id('p:5:3')::text),
  ('mate4', demo_id('p:5:4')::text),
  ('mate1_parent', demo_id('u:dummy:5:1')::text),
  ('fremd', demo_id('u:dummy:4:1')::text);   -- Eltern aus einem Gegner-Team

-- Rechte: nur Trainer*innen dürfen Anfragen erzeugen
select pg_temp.as_user((select v from t_ctx where k = 'kind')::uuid);
select pg_temp.expect_error(format($q$select create_feedback_request(%L, 'Test', now() - interval '2 hours')$q$, (select v from t_ctx where k = 'team')),
                            'Nur Trainer', 'Kind darf keine Anfrage erzeugen');
reset role;

select pg_temp.as_user((select v from t_ctx where k = 'trainer')::uuid);
insert into t_ctx select 'req', create_feedback_request((select v from t_ctx where k = 'team')::uuid, 'Testspiel', now() - interval '2 hours', 48, true)::text;
select pg_temp.expect_error(format($q$select create_feedback_request(%L, 'Test', now(), 0)$q$, (select v from t_ctx where k = 'team')), 'Frist', 'Frist 0 abgelehnt');
reset role;

do $$ begin
  if (select count(*) from feedback_squad where request_id = (select v from t_ctx where k = 'req')::uuid) < 5 then raise exception 'TEST Kader leer'; end if;
  if (select count(*) from feedback_tokens where request_id = (select v from t_ctx where k = 'req')::uuid)
     <> (select count(*) from feedback_squad where request_id = (select v from t_ctx where k = 'req')::uuid) then raise exception 'TEST ein Link je Kaderspieler'; end if;
  raise notice 'ok: Kader und Links angelegt';
end $$;

-- Spieler*in: Formular ohne eigenen Namen in der Mitspielerliste
select pg_temp.as_user((select v from t_ctx where k = 'kind')::uuid);
do $$
declare f jsonb;
begin
  f := feedback_form((select v from t_ctx where k = 'req')::uuid, (select v from t_ctx where k = 'leo')::uuid, null);
  if exists (select 1 from jsonb_array_elements(f -> 'mates') m where m ->> 'player_id' = (select v from t_ctx where k = 'leo')) then
    raise exception 'TEST eigener Name in der Mitspielerliste'; end if;
  if jsonb_array_length(f -> 'categories') < 16 then raise exception 'TEST Kategorien fehlen'; end if;
  raise notice 'ok: eigener Name nicht in der Liste';
end $$;

-- Validierung
select pg_temp.expect_error(format($q$select submit_match_feedback(%L, %L, null, 6, '[]', '{}', '{}', null)$q$,
  (select v from t_ctx where k = 'req'), (select v from t_ctx where k = 'leo')), '1 bis 5', 'Spielgefühl > 5');
select pg_temp.expect_error(format($q$select submit_match_feedback(%L, %L, null, 4, %L, '{}', '{}', null)$q$,
  (select v from t_ctx where k = 'req'), (select v from t_ctx where k = 'leo'),
  json_build_array(json_build_object('player_id', (select v from t_ctx where k = 'leo'), 'strengths', array['fairplay']))), 'nicht selbst', 'Selbstwahl');
select pg_temp.expect_error(format($q$select submit_match_feedback(%L, %L, null, 4, %L, '{}', '{}', null)$q$,
  (select v from t_ctx where k = 'req'), (select v from t_ctx where k = 'leo'),
  json_build_array(json_build_object('player_id', (select v from t_ctx where k = 'mate1'), 'strengths', array['fairplay']),
                   json_build_object('player_id', (select v from t_ctx where k = 'mate2'), 'strengths', array['fairplay']),
                   json_build_object('player_id', (select v from t_ctx where k = 'mate3'), 'strengths', array['fairplay']),
                   json_build_object('player_id', (select v from t_ctx where k = 'mate4'), 'strengths', array['fairplay']))), 'höchstens 3', 'Mehr als 3 Mitspieler');
select pg_temp.expect_error(format($q$select submit_match_feedback(%L, %L, null, 4, %L, '{}', '{}', null)$q$,
  (select v from t_ctx where k = 'req'), (select v from t_ctx where k = 'leo'),
  json_build_array(json_build_object('player_id', (select v from t_ctx where k = 'mate1'), 'strengths', array['fairplay','pressing','torgefahr']))), '1 oder 2', '3 Stärken');
select pg_temp.expect_error(format($q$select submit_match_feedback(%L, %L, null, 4, %L, '{}', '{}', null)$q$,
  (select v from t_ctx where k = 'req'), (select v from t_ctx where k = 'leo'),
  json_build_array(json_build_object('player_id', (select v from t_ctx where k = 'mate1'), 'strengths', array[]::text[]))), '1 oder 2', '0 Stärken');
select pg_temp.expect_error(format($q$select submit_match_feedback(%L, %L, null, 4, '[]', '{fairplay,pressing,torgefahr}', '{}', null)$q$,
  (select v from t_ctx where k = 'req'), (select v from t_ctx where k = 'leo')), 'höchstens 2', '3 eigene Stärken');
select pg_temp.expect_error(format($q$select submit_match_feedback(%L, %L, null, 4, '[]', '{}', '{}', %L)$q$,
  (select v from t_ctx where k = 'req'), (select v from t_ctx where k = 'leo'), repeat('x', 281)), '280', 'Freitext zu lang');

-- Gültig: Mitspieler*innen in Auswahl-Reihenfolge, zweites Absenden ändert statt doppelt
select submit_match_feedback((select v from t_ctx where k = 'req')::uuid, (select v from t_ctx where k = 'leo')::uuid, null, 4,
  json_build_array(json_build_object('player_id', (select v from t_ctx where k = 'mate2'), 'strengths', array['kommunikation']),
                   json_build_object('player_id', (select v from t_ctx where k = 'mate1'), 'strengths', array['fairplay','pressing']))::jsonb,
  '{ballsicherheit}', '{kopfball}', 'Hat Spaß gemacht');
select submit_match_feedback((select v from t_ctx where k = 'req')::uuid, (select v from t_ctx where k = 'leo')::uuid, null, 5,
  json_build_array(json_build_object('player_id', (select v from t_ctx where k = 'mate2'), 'strengths', array['kommunikation']),
                   json_build_object('player_id', (select v from t_ctx where k = 'mate1'), 'strengths', array['fairplay','pressing']))::jsonb,
  '{ballsicherheit}', '{kopfball}', 'Geändert');
reset role;
do $$ begin
  if (select count(*) from match_feedback where request_id = (select v from t_ctx where k = 'req')::uuid and player_id = (select v from t_ctx where k = 'leo')::uuid) <> 1 then
    raise exception 'TEST ein Feedback pro Spieler und Spiel'; end if;
  if (select feeling from match_feedback where request_id = (select v from t_ctx where k = 'req')::uuid and player_id = (select v from t_ctx where k = 'leo')::uuid) <> 5 then
    raise exception 'TEST Bearbeiten bis zur Frist'; end if;
  if (select praised_player_id from match_feedback_praise pr join match_feedback f on f.id = pr.feedback_id
       where f.request_id = (select v from t_ctx where k = 'req')::uuid and pr.ord = 1)::text <> (select v from t_ctx where k = 'mate2') then
    raise exception 'TEST Reihenfolge der Auswahl'; end if;
  if (select count(*) from points_ledger where reason = 'Spiel-Feedback abgegeben' and player_id = (select v from t_ctx where k = 'leo')::uuid
       and created_at > now() - interval '1 minute') <> 1 then raise exception 'TEST Punkte nur einmal'; end if;
  raise notice 'ok: ein Feedback je Spiel, bearbeitbar, Reihenfolge, Punkte einmalig';
end $$;

-- Rechte: Kind/Eltern sehen weder Rücklauf noch Auswertung; fremde Eltern nicht mal das Formular
select pg_temp.as_user((select v from t_ctx where k = 'kind')::uuid);
select pg_temp.expect_error(format('select feedback_status(%L)', (select v from t_ctx where k = 'req')), 'Nur Trainer', 'Kind sieht keinen Rücklauf');
select pg_temp.expect_error(format('select feedback_report(%L)', (select v from t_ctx where k = 'req')), 'Nur Trainer', 'Kind sieht keine Auswertung');
select pg_temp.expect_error(format('select feedback_player_season(%L, %L)', (select v from t_ctx where k = 'mate1'), (select v from t_ctx where k = 'team')),
                            'Nur Trainer', 'Kind sieht keine Saison-Auswertung');
reset role;
select pg_temp.as_user((select v from t_ctx where k = 'fremd')::uuid);
select pg_temp.expect_error(format('select feedback_form(%L, %L, null)', (select v from t_ctx where k = 'req'), (select v from t_ctx where k = 'leo')),
                            'Keine Berechtigung', 'Fremde Eltern: kein Formular');
select pg_temp.expect_error(format('select feedback_export(%L)', (select v from t_ctx where k = 'leo')), 'Keine Berechtigung', 'Fremde Eltern: kein Export');
reset role;

-- Persönlicher Link ohne Login (anon)
insert into t_ctx select 'tok', token from feedback_tokens where request_id = (select v from t_ctx where k = 'req')::uuid and player_id = (select v from t_ctx where k = 'mate1')::uuid;
select pg_temp.as_user(null);
select pg_temp.expect_error($q$select feedback_form(null, null, 'falsch')$q$, 'ungültig', 'Falscher Link');
do $$
declare tok text; f jsonb;
begin
  tok := (select v from t_ctx where k = 'tok');
  f := feedback_form(null, null, tok);
  if (f -> 'me' ->> 'player_id') <> (select v from t_ctx where k = 'mate1') then raise exception 'TEST Link gehört zur falschen Person'; end if;
  perform submit_match_feedback((select v from t_ctx where k = 'req')::uuid, null, tok, 3, '[]'::jsonb, '{}', '{}', null);
  -- gelobt wofür? nur zusammengefasst, ohne Namen (Trainer hat es eingeschaltet)
  if exists (select 1 from jsonb_array_elements(my_feedback_praise(null, tok)) x where x ? 'player' or x ? 'nickname') then raise exception 'TEST Lob mit Namen'; end if;
  if (select (x ->> 'n')::int from jsonb_array_elements(my_feedback_praise(null, tok)) x where x ->> 'code' = 'fairplay') <> 1 then raise exception 'TEST Lob-Zusammenfassung'; end if;
  raise notice 'ok: persönlicher Link, Lob nur zusammengefasst';
end $$;
select pg_temp.expect_error($q$select feedback_status((select v from t_ctx where k = 'req')::uuid)$q$, 'permission denied', 'Anon: kein Rücklauf');
reset role;

-- Trainer*in: Rücklauf und Auswertung
select pg_temp.as_user((select v from t_ctx where k = 'trainer')::uuid);
do $$
declare s jsonb; r jsonb;
begin
  s := feedback_status((select v from t_ctx where k = 'req')::uuid);
  if (select count(*) from jsonb_array_elements(s -> 'squad') x where (x ->> 'done')::boolean) <> 2 then raise exception 'TEST Rücklauf'; end if;
  r := feedback_report((select v from t_ctx where k = 'req')::uuid);
  if (r ->> 'count')::int <> 2 or (r ->> 'feeling')::numeric <> 4 then raise exception 'TEST Auswertung Schnitt: %', r ->> 'feeling'; end if;
  raise notice 'ok: Rücklauf und Auswertung';
end $$;
-- Frist: danach kein Absenden mehr
select update_feedback_request((select v from t_ctx where k = 'req')::uuid, now() - interval '1 minute');
reset role;
select pg_temp.as_user((select v from t_ctx where k = 'kind')::uuid);
do $$ begin
  -- Frist kann nicht vor Anstoß + 1 h liegen; Anstoß war vor 2 h → Frist liegt jetzt in der Vergangenheit
  perform submit_match_feedback((select v from t_ctx where k = 'req')::uuid, (select v from t_ctx where k = 'leo')::uuid, null, 4, '[]'::jsonb, '{}', '{}', null);
  raise exception 'TEST Frist wurde nicht geprüft';
exception when others then
  if position('Frist' in sqlerrm) = 0 then raise; end if;
  raise notice 'ok: nach der Frist gesperrt';
end $$;
reset role;

-- Löschen pro Spieler*in
select pg_temp.as_user((select v from t_ctx where k = 'trainer')::uuid);
select feedback_delete_player((select v from t_ctx where k = 'mate1')::uuid);
reset role;
do $$ begin
  if exists (select 1 from match_feedback_praise where praised_player_id = (select v from t_ctx where k = 'mate1')::uuid)
     or exists (select 1 from match_feedback where player_id = (select v from t_ctx where k = 'mate1')::uuid) then raise exception 'TEST Löschen'; end if;
  raise notice 'ok: Löschen je Spieler*in';
end $$;

do $$ begin raise notice 'ALLE TESTS OK'; end $$;
rollback;
