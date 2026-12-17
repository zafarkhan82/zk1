-- Spiel-Feedback in der Demo: eine feste Test-Anfrage für das letzte Spiel von D1.
-- Die Feedback-Tabellen sind NICHT im nächtlichen demo_reset – Antworten der Tester*innen bleiben erhalten.
-- Die Test-Anfrage bleibt dauerhaft offen (Frist wird bei jedem Reset auf +2 Tage geschoben),
-- persönliche Links bleiben gleich (Tokens werden nur einmal erzeugt).
-- Beispiel-Antwort nur von Leo (erfundene Demo-Person) – keine erfundenen Antworten echter Kinder.

create or replace function demo_seed_feedback(our_team uuid, u_trainer uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  rid uuid := demo_id('fb:test');
  leo uuid := demo_id('p:leo');
  fid uuid;
begin
  insert into feedback_requests (id, team_id, match_id, title, kickoff, deadline, show_praise, retain_until, created_by)
  select rid, our_team, demo_id('m:past'), 'Testspiel: ' || m.team_name || ' – ' || m.opponent, m.kickoff, now() + interval '2 days', true,
         season_end(m.kickoff::date), u_trainer
    from matches m where m.id = demo_id('m:past')
  on conflict (id) do update set deadline = now() + interval '2 days', kickoff = excluded.kickoff, title = excluded.title, match_id = excluded.match_id;

  -- Kader: ganzes Team (in der Demo ist nur Leo in der Aufstellung eingetragen)
  insert into feedback_squad (request_id, player_id, position, jersey)
  select rid, m.player_id, case when m.player_id = leo then 'Mittelfeld' end, case when m.player_id = leo then 8 end
    from team_members m where m.team_id = our_team and m.status = 'approved' and m.to_date is null
  on conflict do nothing;
  insert into feedback_tokens (token, request_id, player_id)
  select replace(replace(encode(extensions.gen_random_bytes(18), 'base64'), '+', '-'), '/', '_'), rid, s.player_id
    from feedback_squad s where s.request_id = rid
  on conflict do nothing;

  -- Leos Beispiel-Feedback (einmalig)
  if not exists (select 1 from match_feedback where request_id = rid and player_id = leo) then
    insert into match_feedback (request_id, player_id, feeling, good, work, note, via)
    values (rid, leo, 4, '{ballsicherheit,torgefahr}', '{schwacher_fuss}', 'Ich würde gern mal im Sturm spielen.', 'login')
    returning id into fid;
  end if;
end $$;
revoke execute on function demo_seed_feedback(uuid, uuid) from public, anon, authenticated;
