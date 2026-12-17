-- Go4Pro 0030: Vorführ-Demo für Sponsoren.
--   demo_reset() löscht alle Nutzerdaten (Struktur bleibt: Bundesländer, Verbände, Kreise, Staffeln, Übungen, Einstellungen)
--   und legt die Demo neu an: je Rolle eine Person, die D-Jugend-Staffel „3. Kreisklasse Offenbach (KV Mühlheim)“ mit Dummy-Spieler*innen,
--   Begegnungen, Bewertungen, Punkte, Partner mit Gutscheinen, Sponsoring-Gesuch und öffentliche Seiten.
--   Ein Zeitplan (pg_cron) setzt täglich um 00:01 Uhr deutscher Zeit alles zurück.
--   Die App-Funktionen selbst bleiben unverändert.

create extension if not exists pg_cron;

-- Teams der Staffel „3. Kreisklasse Offenbach (KV Mühlheim)“, D-Junioren (Tabellenstand nach Ergebnissen bis 29.11.2026).
-- role: ours = eigenes Team, past = letzter Gegner (3:3), next = nächster Gegner. Nur diese drei bekommen Dummy-Spieler*innen.
drop table if exists demo_teams;
create table demo_teams (
  pos int primary key,
  club_name text not null,
  team_suffix text not null default 'D1',
  display text not null,
  role text check (role in ('ours', 'past', 'next')),
  platz int, spiele int, gewonnen int, unentschieden int, verloren int, tore_plus int, tore_minus int, punkte int
);
alter table demo_teams enable row level security;
insert into demo_teams values
  (1, 'FC Germania Bieber', '2', 'FC Germ. Bieber 2', null, 1, 6, 5, 0, 1, 36, 13, 15),
  (2, 'SVG Steinheim', 'II', 'SVG Steinheim II', null, 2, 5, 5, 0, 0, 21, 12, 15),
  (3, 'SG Wiking 03 Offenbach', '2', 'SG Wiking 03 Offenbach 2', null, 3, 6, 4, 1, 1, 15, 3, 13),
  (4, 'OSC Rosenhöhe', 'III', 'OSC Rosenhöhe III', null, 4, 6, 3, 0, 3, 14, 8, 9),
  (5, 'KV Mühlheim', 'D1', 'KV Mühlheim', 'ours', 5, 5, 2, 2, 1, 20, 16, 8),
  (6, 'Spvgg. Dietesheim', 'II', 'Spvgg. Dietesheim II', null, 6, 6, 2, 0, 4, 14, 11, 6),
  (7, 'SSG Langen', 'D1', 'SSG Langen', null, 7, 6, 1, 1, 4, 8, 30, 4),
  (8, 'TV Rembrücken', 'D1', 'TV Rembrücken', null, 8, 5, 1, 0, 4, 13, 28, 3),
  (9, 'HFC Bürgel', '2', 'HFC Bürgel 2', 'next', 9, 5, 1, 0, 4, 5, 21, 3),
  (10, 'SKG Sprendlingen', 'II', 'SKG Sprendlingen II', 'past', 10, 4, 0, 2, 2, 6, 10, 2);

-- Konten, die beim Zurücksetzen erhalten bleiben (eigene Konten des Betreibers)
create table if not exists demo_keep_accounts (email text primary key);
alter table demo_keep_accounts enable row level security;
insert into demo_keep_accounts values ('khan.zafrullah@gmail.com'), ('zafar@zafar.de'), ('noah@zafar.de') on conflict do nothing;

create or replace function demo_id(p text) returns uuid language sql immutable as $$ select md5('go4pro-demo:' || p)::uuid $$;

-- Demo-Rollen (feste IDs, Anmeldung über die Edge Function demo-login)
create or replace function demo_accounts() returns table (role text, id uuid, email text, name text, mode text)
language sql immutable as $$
  values ('kind', demo_id('u:kind'), 'kind@demo.go4pro.invalid', 'Leo', 'spieler'),
         ('eltern', demo_id('u:eltern'), 'eltern@demo.go4pro.invalid', 'Sandra (Mama von Leo)', 'eltern'),
         ('trainer', demo_id('u:trainer'), 'trainer@demo.go4pro.invalid', 'Coach Marco', 'trainer'),
         ('admin', demo_id('u:admin'), 'admin@demo.go4pro.invalid', 'Petra (Kreis-Admin)', 'admin'),
         ('partner', demo_id('u:partner'), 'partner@demo.go4pro.invalid', 'Sporthaus Main', null)
$$;

create or replace function demo_ensure_user(p_id uuid, p_email text, p_name text) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if not exists (select 1 from auth.users where id = p_id) then
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, confirmation_token, recovery_token,
                            email_change_token_new, email_change, email_change_token_current, phone_change, phone_change_token, reauthentication_token,
                            raw_app_meta_data, raw_user_meta_data, created_at, updated_at, is_sso_user, is_anonymous)
    values ('00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated', p_email, '', now(), '', '', '', '', '', '', '', '',
            '{"provider":"email","providers":["email"],"demo":true}'::jsonb, jsonb_build_object('full_name', p_name), now(), now(), false, false);
    insert into auth.identities (id, provider_id, user_id, identity_data, provider, created_at, updated_at, last_sign_in_at)
    values (gen_random_uuid(), p_id::text, p_id, jsonb_build_object('sub', p_id::text, 'email', p_email, 'email_verified', true), 'email', now(), now(), now());
  end if;
  insert into profiles (id, email, display_name) values (p_id, p_email, p_name) on conflict (id) do nothing;
  update profiles set display_name = p_name, avatar = null, app_mode = null, is_test = true where id = p_id;
end $$;

-- ───────────────────────── Demo anlegen ─────────────────────────
create or replace function demo_seed() returns void
language plpgsql security definer set search_path = public as $$
declare
  today date := (now() at time zone 'Europe/Berlin')::date;
  season text := '2026/27';
  kreis uuid := (select id from org_units where kind = 'kreis' and name = 'Offenbach' limit 1);
  st uuid := (select id from staffeln where kreis_id = (select id from org_units where kind = 'kreis' and name = 'Offenbach' limit 1)
                and age_group = 'D' and name = '3. Kreisklasse Offenbach (KV Mühlheim)' limit 1);
  u_kind uuid := demo_id('u:kind'); u_eltern uuid := demo_id('u:eltern'); u_trainer uuid := demo_id('u:trainer');
  u_admin uuid := demo_id('u:admin'); u_partner uuid := demo_id('u:partner');
  a record; t record;
  our_club uuid; our_team uuid; opp_team uuid; opp2_team uuid;
  leo uuid := demo_id('p:leo'); mia uuid := demo_id('p:mia');
  first_names text[] := array['Ben','Paul','Jonas','Elias','Finn','Luis','Emil','Noah','Felix','Anton','Henry','Theo','Mats','Lina','Emma',
                              'Ella','Mila','Lea','Jakob','Tim','Moritz','Nico','Luca','Samu','Ida','Malik','Yusuf','Deniz','Arda','Can',
                              'Leon','Max','Oskar','Karl','Ole','Jan','Erik','Milan','Levi','Tom','Hannes','Juri','Aaron','Adam','Liam',
                              'Leni','Zoe','Mira','Nele','Romy','Jule','Clara','Tilda','Amir','Omar','Kian','Rafael','Diego','Tarek','Vito'];
  positions text[] := array['Tor','Abwehr','Abwehr','Abwehr','Mittelfeld','Mittelfeld','Mittelfeld','Mittelfeld','Sturm','Sturm','Mittelfeld'];
  -- Tester*innen der D1 (Testphase Spiel-Feedback) – datensparsam: Vorname + Anfangsbuchstabe
  testers text[] := array['Imad B.','Edin M.','Bilal Ö.','Akram A.','Dušan M.','Mert Ü.','Emir Ü.','Almir','Toni D.','Noah K.','Nafees A.',
                          'Alyas H.','Michele A.','Aron W.','Joshua','Ayub','Kind (Mohammed)','Kind (Salim)','Alican','Francesko','Nathan',
                          'Noah S.','Finn K.'];
  n int := 0; i int; pid uuid; uid uuid; e_tr1 uuid; e_spiel uuid; e_tr2 uuid; e_today uuid; m_past uuid;
  enc record; r record; v int; cnt int;
  partner uuid := demo_id('partner'); v1 uuid := demo_id('v:schuhe'); v2 uuid := demo_id('v:torwart'); v3 uuid := demo_id('v:eis');
  listing uuid := demo_id('listing:team');
begin
  if kreis is null or st is null then raise exception 'Kreis Offenbach bzw. Staffel 3. Kreisklasse fehlt.'; end if;
  perform setseed(0.42);

  -- Rollen-Konten
  for a in select * from demo_accounts() loop
    perform demo_ensure_user(a.id, a.email, a.name);
    update profiles set app_mode = a.mode where id = a.id;
  end loop;

  -- Vereine und D-Jugend-Teams der Staffel
  for t in select * from demo_teams order by pos loop
    insert into clubs (id, name, city, association, district, country, status, created_by, approved_by, kreis_id, active, is_test)
    values (demo_id('club:' || t.pos), t.club_name, null, 'Hessischer Fußball-Verband', 'Offenbach', 'DE', 'approved', u_admin, u_admin, kreis, true, true);
    insert into teams (id, club_id, name, age_group, season, join_code, active, created_by, league, staffel_id, is_test)
    values (demo_id('team:' || t.pos), demo_id('club:' || t.pos), t.team_suffix, 'D', season, upper(substr(md5('join' || t.pos), 1, 6)), true, u_admin,
            '3. Kreisklasse Offenbach', st, true);
    insert into league_tables (staffel_id, team_key, team_id, team_name, platz, spiele, gewonnen, unentschieden, verloren, tore_plus, tore_minus, punkte, updated_at)
    values (st, 'demo:' || t.pos, demo_id('team:' || t.pos), t.display, t.platz, t.spiele, t.gewonnen, t.unentschieden, t.verloren,
            t.tore_plus, t.tore_minus, t.punkte, now());
    if t.role = 'ours' then our_club := demo_id('club:' || t.pos); our_team := demo_id('team:' || t.pos); end if;
  end loop;
  -- E-Jugend für die Schwester
  insert into teams (id, club_id, name, age_group, season, join_code, active, created_by, league, is_test)
  values (demo_id('team:e'), our_club, 'E1', 'E', season, 'DEMOE1', true, u_admin, 'Kreisklasse', true);
  opp_team := (select demo_id('team:' || pos) from demo_teams where role = 'past');
  opp2_team := (select demo_id('team:' || pos) from demo_teams where role = 'next');

  -- Staff: Trainer, Vereins-Admin, Kreis-Admin
  -- Kreis-Admin ist nur Kreis-Admin (keine Vereinsrolle, also keine Trainer-Rechte)
  insert into club_memberships (club_id, user_id, role, status, approved_by, valid_from) values
    (our_club, u_trainer, 'trainer', 'approved', u_admin, today - 400);
  insert into team_staff (team_id, user_id, status, approved_by, from_date) values
    (our_team, u_trainer, 'approved', u_admin, today - 400),
    (demo_id('team:e'), u_trainer, 'approved', u_admin, today - 400);
  insert into org_admins (unit_id, user_id, appointed_by) values (kreis, u_admin, u_admin);
  -- Der echte D1-Trainer (behaltene Konten) ist in der Testphase Trainer der D1 – für das Spiel-Feedback
  insert into club_memberships (club_id, user_id, role, status, approved_by, valid_from)
  select our_club, u.id, 'trainer', 'approved', u_admin, today - 400 from auth.users u join demo_keep_accounts k on lower(k.email) = lower(u.email)
   where lower(u.email) in ('zafar@zafar.de', 'khan.zafrullah@gmail.com') on conflict do nothing;
  insert into team_staff (team_id, user_id, status, approved_by, from_date)
  select our_team, u.id, 'approved', u_admin, today - 400 from auth.users u join demo_keep_accounts k on lower(k.email) = lower(u.email)
   where lower(u.email) in ('zafar@zafar.de', 'khan.zafrullah@gmail.com') on conflict do nothing;
  -- Trainer*innen der Gegner (Dummy-Konten), damit dort auch bewertet wird
  for t in select * from demo_teams where role in ('past', 'next') loop
    uid := demo_id('u:coach:' || t.pos);
    perform demo_ensure_user(uid, 'coach' || t.pos || '@demo.go4pro.invalid', 'Trainer*in ' || t.display);
    insert into club_memberships (club_id, user_id, role, status, approved_by, valid_from) values (demo_id('club:' || t.pos), uid, 'trainer', 'approved', u_admin, today - 300);
    insert into team_staff (team_id, user_id, status, approved_by, from_date) values (demo_id('team:' || t.pos), uid, 'approved', u_admin, today - 300);
  end loop;

  -- Demo-Familie: Leo (D-Jugend, eigenes Login) und Mia (E-Jugend)
  insert into players (id, nickname, birth_year, preferred_position, guardian_user_id, own_user_id, usage_consent_at, public_consent_at, landing_consent_at, code, is_test)
  values (leo, 'Leo', 2015, 'Mittelfeld', u_eltern, u_kind, now() - interval '90 days', now() - interval '60 days', now() - interval '20 days', 'LEO015', true),
         (mia, 'Mia', 2017, 'Sturm', u_eltern, null, now() - interval '90 days', null, null, 'MIA017', true);
  insert into team_members (team_id, player_id, jersey_number, status, approved_by, from_date) values
    (our_team, leo, 8, 'approved', u_trainer, today - 380), (demo_id('team:e'), mia, 11, 'approved', u_trainer, today - 200);
  insert into subscriptions (player_id, payer_user_id, plan, status, valid_from, valid_until, provider, amount_cents, currency)
  values (leo, u_eltern, 'jahr', 'active', now() - interval '30 days', now() + interval '335 days', 'manual', 2000, 'EUR');

  -- Spieler*innen: unser Team D1 = die echten Tester*innen der Testphase (nur Vorname + Anfangsbuchstabe,
  -- Position/Rückennummer pflegt der Trainer); die Gegner-Teams haben je 11 Dummy-Spieler*innen.
  -- Feste IDs (p:<pos>:<i>), damit Spiel-Feedback den nächtlichen Reset übersteht.
  for t in select * from demo_teams where role is not null order by pos loop
    for i in 1 .. (case when t.role = 'ours' then array_length(testers, 1) else 11 end) loop
      pid := demo_id('p:' || t.pos || ':' || i);
      uid := demo_id('u:dummy:' || t.pos || ':' || i);
      if t.role = 'ours' then
        perform demo_ensure_user(uid, 'eltern' || t.pos || '-' || i || '@demo.go4pro.invalid', 'Eltern von ' || testers[i]);
        insert into players (id, nickname, birth_year, preferred_position, guardian_user_id, usage_consent_at, code, is_test)
        values (pid, testers[i], 2015, 'Noch offen', uid, now() - interval '100 days', upper(substr(md5('code' || t.pos || ':' || i), 1, 6)), true);
        insert into team_members (team_id, player_id, jersey_number, status, approved_by, from_date)
        values (our_team, pid, null, 'approved', u_trainer, today - 300);
      else
        n := n + 1;
        perform demo_ensure_user(uid, 'eltern' || t.pos || '-' || i || '@demo.go4pro.invalid', 'Eltern von ' || first_names[n]);
        insert into players (id, nickname, birth_year, preferred_position, guardian_user_id, usage_consent_at, public_consent_at, code, is_test)
        values (pid, first_names[n], 2014 + (i % 2), positions[i], uid, now() - interval '100 days',
                case when i % 3 = 0 then now() - interval '50 days' end, upper(substr(md5('code' || t.pos || ':' || i), 1, 6)), true);
        insert into team_members (team_id, player_id, jersey_number, status, approved_by, from_date)
        values (demo_id('team:' || t.pos), pid, i, 'approved', u_trainer, today - 300);
      end if;
    end loop;
  end loop;
  -- Offene Beitrittsanfrage für den Trainer
  uid := demo_id('u:dummy:neu');
  perform demo_ensure_user(uid, 'neu@demo.go4pro.invalid', 'Eltern von Kenan');
  insert into players (id, nickname, birth_year, preferred_position, guardian_user_id, usage_consent_at, code, is_test)
  values (demo_id('p:neu'), 'Kenan', 2015, 'Abwehr', uid, now(), 'KEN015', true);
  insert into team_members (team_id, player_id, jersey_number, status, from_date) values (our_team, demo_id('p:neu'), 15, 'pending', today);
  -- Offener Vereinsantrag für die Kreis-Admin
  insert into clubs (id, name, city, association, district, country, status, created_by, kreis_id, active, is_test)
  values (demo_id('club:antrag'), 'SC Neuzugang', 'Offenbach', 'Hessischer Fußball-Verband', 'Offenbach', 'DE', 'pending', uid, kreis, true, true);

  -- Spiele: eines gespielt (3:1), eines in 3 Tagen
  m_past := demo_id('m:past');
  insert into matches (id, club_id, team_name, opponent, kickoff, competition, is_home, goals_for, goals_against, created_by, team_id, season, age_group, venue, opponent_club_id)
  values (m_past, our_club, 'D1', (select display from demo_teams where role = 'past'), ((today - 3)::timestamp + time '11:00') at time zone 'Europe/Berlin',
          '3. Kreisklasse Offenbach', true, 3, 3, u_trainer, our_team, season, 'D', 'Sportplatz Mühlheim', (select demo_id('club:' || pos) from demo_teams where demo_id('team:' || pos) = opp_team)),
         (demo_id('m:next'), our_club, 'D1', (select display from demo_teams where role = 'next'), ((today + 1)::timestamp + time '18:00') at time zone 'Europe/Berlin',
          '3. Kreisklasse Offenbach', false, null, null, u_trainer, our_team, season, 'D', null, (select demo_id('club:' || pos) from demo_teams where demo_id('team:' || pos) = opp2_team));
  insert into match_appearances (match_id, player_id, minutes, position, jersey_number, started, goals, assists, status, player_confirmed_at, trainer_confirmed_at, created_by)
  values (m_past, leo, 50, 'Mittelfeld', 8, true, 1, 1, 'confirmed', now() - interval '2 days', now() - interval '2 days', u_trainer);

  -- Begegnungen der letzten Tage
  e_tr1 := demo_id('e:tr1'); e_spiel := demo_id('e:spiel'); e_tr2 := demo_id('e:tr2'); e_today := demo_id('e:today');
  insert into encounters (id, kind, team_id, opponent_team_id, match_key, title, occurred_on, created_by, created_at) values
    (e_tr1, 'training', our_team, null, null, 'Training: Passen & Freilaufen', today - 5, u_trainer, now() - interval '5 days'),
    (e_spiel, 'spiel', our_team, opp_team, 'm:' || m_past::text, 'KV Mühlheim – ' || (select display from demo_teams where role = 'past'), today - 3, u_trainer, now() - interval '3 days'),
    (e_tr2, 'training', our_team, null, null, 'Training: Torschuss', today - 1, u_trainer, now() - interval '1 day'),
    (e_today, 'training', our_team, null, null, 'Training heute', today, u_trainer, now() - interval '2 hours');

  -- Bewertungen: Trainer*in bewertet alle, Mitspieler*innen gegenseitig, Gegner nach dem Spiel
  for enc in select * from encounters where id in (e_tr1, e_spiel, e_tr2) order by occurred_on loop
    -- Trainer*in: alle 6 Kategorien
    for r in select m.player_id from team_members m where m.team_id = our_team and m.status = 'approved' loop
      insert into ratings (encounter_id, rated_player_id, rater_user_id, rater_player_id, rater_role, technik, spielverstaendnis, athletik, einsatz, fairplay, teamgeist, avg_stars, created_at)
      select enc.id, r.player_id, u_trainer, null, 'trainer', a1, a2, a3, a4, a5, a6, round((a1 + a2 + a3 + a4 + a5 + a6)::numeric / 6, 2),
             (enc.occurred_on::timestamp + time '19:00') at time zone 'Europe/Berlin' + (random() * interval '40 minutes')
        from (select case when r.player_id = leo then 5 else 3 + floor(random() * 3)::int end a1, 3 + floor(random() * 3)::int a2,
                     3 + floor(random() * 3)::int a3, case when r.player_id = leo then 6 else 4 + floor(random() * 3)::int end a4,
                     4 + floor(random() * 3)::int a5, 4 + floor(random() * 3)::int a6) s;
    end loop;
    -- Mitspieler*innen: jede*r bewertet 4 zufällige Teamkolleg*innen, Leo bekommt von allen eine Bewertung
    for r in select m.player_id, p.guardian_user_id, p.own_user_id from team_members m join players p on p.id = m.player_id
              where m.team_id = our_team and m.status = 'approved' and m.player_id <> leo loop
      insert into ratings (encounter_id, rated_player_id, rater_user_id, rater_player_id, rater_role, technik, einsatz, fairplay, teamgeist, avg_stars, created_at)
      select enc.id, x.player_id, r.guardian_user_id, r.player_id, 'mitspieler', s1, s2, s3, s4, round((s1 + s2 + s3 + s4)::numeric / 4, 2),
             (enc.occurred_on::timestamp + time '18:30') at time zone 'Europe/Berlin' + (random() * interval '3 hours')
        from (select m2.player_id from team_members m2 where m2.team_id = our_team and m2.status = 'approved' and m2.player_id <> r.player_id
               order by (m2.player_id = leo) desc, random() limit 5) x,
             lateral (select case when x.player_id = leo then 4 + floor(random() * 3)::int else 3 + floor(random() * 4)::int end s1,
                             case when x.player_id = leo then 5 + floor(random() * 2)::int else 3 + floor(random() * 4)::int end s2,
                             4 + floor(random() * 3)::int s3, 4 + floor(random() * 3)::int s4) s
      on conflict do nothing;
    end loop;
    -- Leo bewertet seine Mitspieler*innen (+10 Punkte je Bewertung, max. 10 am Tag)
    cnt := 0;
    for r in select m.player_id from team_members m where m.team_id = our_team and m.status = 'approved' and m.player_id <> leo order by m.jersey_number loop
      cnt := cnt + 1;
      insert into ratings (id, encounter_id, rated_player_id, rater_user_id, rater_player_id, rater_role, technik, einsatz, fairplay, teamgeist, avg_stars, created_at)
      values (demo_id('r:leo:' || enc.id || ':' || r.player_id), enc.id, r.player_id, u_kind, leo, 'mitspieler', 4, 5, 5, 5, 4.75,
              (enc.occurred_on::timestamp + time '20:00') at time zone 'Europe/Berlin' + cnt * interval '1 minute');
      if cnt <= 10 then
        insert into points_ledger (player_id, amount, reason, ref_id, created_at)
        values (leo, 10, 'Bewertung abgegeben', demo_id('r:leo:' || enc.id || ':' || r.player_id), (enc.occurred_on::timestamp + time '20:00') at time zone 'Europe/Berlin' + cnt * interval '1 minute');
      end if;
    end loop;
  end loop;
  -- Trainer-Punkte (Bewertungen der letzten Wochen)
  insert into points_ledger (user_id, amount, reason, created_at)
  select u_trainer, 10, 'Bewertung abgegeben', now() - (d || ' days')::interval from generate_series(1, 34) d;
  -- Gegner nach dem Spiel: 6 Spieler*innen des Gegners bewerten Leo und weitere
  for r in select m.player_id, p.guardian_user_id from team_members m join players p on p.id = m.player_id
            where m.team_id = opp_team order by m.jersey_number limit 6 loop
    insert into ratings (encounter_id, rated_player_id, rater_user_id, rater_player_id, rater_role, technik, einsatz, fairplay, avg_stars, created_at)
    select e_spiel, x.player_id, r.guardian_user_id, r.player_id, 'gegner', s1, s2, s3, round((s1 + s2 + s3)::numeric / 3, 2),
           ((today - 3)::timestamp + time '15:00') at time zone 'Europe/Berlin' + (random() * interval '5 hours')
      from (select m2.player_id from team_members m2 where m2.team_id = our_team and m2.status = 'approved'
             order by (m2.player_id = leo) desc, random() limit 3) x,
           lateral (select 3 + floor(random() * 4)::int s1, 4 + floor(random() * 3)::int s2, 4 + floor(random() * 3)::int s3) s
    on conflict do nothing;
  end loop;
  -- Heute: zwei Mitspieler*innen haben Leo schon bewertet (wirkt „live“), Leo selbst hat noch offen
  insert into ratings (encounter_id, rated_player_id, rater_user_id, rater_player_id, rater_role, technik, einsatz, fairplay, teamgeist, avg_stars, created_at)
  select e_today, leo, p.guardian_user_id, p.id, 'mitspieler', 5, 6, 5, 6, 5.5, now() - (row_number() over () * interval '25 minutes')
    from team_members m join players p on p.id = m.player_id where m.team_id = our_team and m.status = 'approved' and p.id <> leo
   order by m.jersey_number limit 2;

  -- Übungen (Können) für Leo und Mia
  insert into exercise_entries (player_id, exercise_id, club_id, team_id, level, value, achieved, status, player_confirmed_at, trainer_confirmed_at, trainer_user_id,
                                created_by, created_at, season, age_group)
  select leo, x.ex, our_club, our_team, x.lv::level, null, true, 'confirmed', now() - (x.d || ' days')::interval, now() - (x.d || ' days')::interval, u_trainer,
         u_kind, now() - (x.d || ' days')::interval, season, 'D'
    from (values ('jonglieren','gold',95), ('ballannahme-wand','gold',80), ('slalom','silber',70), ('finten','silber',60), ('wandpass','gold',50),
                 ('passgenauigkeit','silber',42), ('torschuss-ecken','gold',35), ('schwacher-fuss','silber',28), ('koordinationsleiter','gold',40),
                 ('sprint-20','silber',33), ('shuttle-run','silber',9), ('spielanalyse','bronze',6), ('rondo','gold',3), ('eins-gegen-eins','silber',1)) x(ex, lv, d)
   where exists (select 1 from exercises where id = x.ex);
  insert into exercise_entries (player_id, exercise_id, club_id, team_id, level, achieved, status, player_confirmed_at, created_by, created_at, season, age_group)
  select mia, x.ex, our_club, demo_id('team:e'), 'bronze', true, 'confirmed', now() - (x.d || ' days')::interval, u_eltern, now() - (x.d || ' days')::interval, season, 'E'
    from (values ('jonglieren', 9), ('slalom', 5), ('ball-prellen', 2)) x(ex, d) where exists (select 1 from exercises where id = x.ex);

  -- Partner mit Gutscheinen; Leo hat einen eingelöst
  insert into partners (id, name, category, description, website, contact_email, status, owner_user_id, approved_by, created_at)
  values (partner, 'Sporthaus Main', 'sport', 'Fußballschuhe, Trikots und Torwarthandschuhe – Beratung vom Ex-Profi. (Demo-Partner)',
          'https://example.com', 'partner@demo.go4pro.invalid', 'approved', u_partner, u_admin, now() - interval '40 days');
  insert into vouchers (id, partner_id, title, description, points_cost, shared_code, uses_pool, stock, valid_until, active) values
    (v1, partner, '10 € auf Fußballschuhe', 'Ab 49 € Einkaufswert, im Laden und online.', 100, 'DEMO-SCHUH10', false, 500, today + 120, true),
    (v2, partner, 'Probetraining Torwartschule', '90 Minuten mit unserem Torwart-Coach.', 150, 'DEMO-TW90', false, 20, today + 60, true),
    (v3, partner, 'Eis für das ganze Team', 'Nach dem nächsten Heimspiel – für bis zu 15 Kinder.', 800, 'DEMO-EIS15', false, 5, today + 30, true);
  insert into redemptions (id, voucher_id, player_id, user_id, points, code, created_at, check_code, expires_on)
  values (demo_id('red:leo'), v1, leo, u_eltern, 100, 'DEMO-SCHUH10', now() - interval '1 day', 'G4P-LEO8KV', today + 120);
  -- Leo (eigener Zugang, unter 16) hat einen weiteren Gutschein bei den Eltern angefragt
  insert into redemption_requests (voucher_id, player_id, requested_by, created_at) values (v2, leo, u_kind, now() - interval '3 hours');
  insert into points_ledger (player_id, amount, reason, ref_id, created_at) values (leo, -100, 'Gutschein: 10 € auf Fußballschuhe', demo_id('red:leo'), now() - interval '1 day');

  -- Sponsoring: Team-Gesuch (Tabellenführer) mit offenem Angebot
  insert into sponsor_listings (id, kind, team_id, title, pitch, needs, amount_wanted, status, created_by, created_at)
  values (listing, 'team', our_team, 'D-Jugend mit Torhunger sucht Trikotsponsor',
          '20 Tore in 5 Spielen, darunter ein 9:3 in Rembrücken: Unsere D-Jugend in der 3. Kreisklasse Offenbach spielt mutig nach vorn. 16 Kinder, zwei Trainings pro Woche, starker Teamgeist – zur Rückrunde möchten wir in neuen Trikots auflaufen.',
          'Trikotsatz mit Rückennummern, Aufwärmshirts', 1200, 'aktiv', u_trainer, now() - interval '6 days');
  insert into sponsor_offers (listing_id, partner_id, message, amount, status, created_at)
  values (listing, partner, 'Wir statten euch gern mit einem kompletten Trikotsatz aus – inklusive Logo-Druck. Lasst uns sprechen!', 900, 'offen', now() - interval '2 days');

  -- Öffentliche Seiten
  insert into landing_pages (kind, player_id, slug, headline, bio, highlights, published, updated_at)
  values ('spieler', leo, 'leo-demo', 'Spielmacher mit gutem linken Fuß',
          'Ich spiele seit ich fünf bin bei KV Mühlheim. Am liebsten im zentralen Mittelfeld – Pässe in die Tiefe sind mein Ding.',
          '3. Kreisklasse Offenbach 2026 · 1 Tor, 1 Vorlage beim 3:3 gegen Sprendlingen', true, now() - interval '3 days');
  insert into landing_pages (kind, user_id, slug, headline, bio, highlights, published, updated_at)
  values ('trainer', u_trainer, 'coach-marco-demo', 'Technik zuerst – Spaß immer',
          'DFB-C-Lizenz, seit 8 Jahren Jugendtrainer. Mein Ziel: Jedes Kind wird in jedem Training ein bisschen besser.',
          'Kreismeister E-Jugend 2024 · 20 Tore in den ersten 5 Spielen 2026', true, now() - interval '10 days');

  -- Nachrichten
  insert into news (club_id, team_id, kind, title, body, author_label, pinned, published_at, created_by, is_test) values
    (our_club, our_team, 'training', 'Treffpunkt zum Auswärtsspiel', 'Wir treffen uns morgen um 17:15 Uhr am Sportplatz Bürgel. Wer mitfahren möchte: Fahrgemeinschaften stehen im Termin.', 'Coach Marco', false, now() - interval '5 hours', u_trainer, true),
    (our_club, our_team, 'lob', 'Moral bewiesen!', '3:3 gegen Sprendlingen – zweimal zurückgekommen. Danke für eure fairen Bewertungen nach dem Spiel. Morgen 18 Uhr geht es nach Bürgel!', 'Coach Marco', true, now() - interval '2 days', u_trainer, true),
    (null, null, 'info', 'Willkommen in der Go4Pro-Demo', 'Alle Personen und Daten sind erfunden. Die Demo wird jede Nacht um 00:01 Uhr zurückgesetzt.', 'Go4Pro', true, now() - interval '1 day', u_admin, true);

  -- ───── Team-Organisation (Termine, Fahrgemeinschaften, Plan, Notizen, Kasse) ─────
  insert into events (id, team_id, kind, title, starts_at, ends_at, meet_at, location_name, address, notes, encounter_id, created_by) values
    (demo_id('ev:today'), our_team, 'training', 'Training', (today::timestamp + time '17:30') at time zone 'Europe/Berlin', (today::timestamp + time '19:00') at time zone 'Europe/Berlin',
     (today::timestamp + time '17:15') at time zone 'Europe/Berlin', 'Sportplatz Mühlheim, Kunstrasen', 'Dietesheimer Straße, 63165 Mühlheim am Main', 'Schienbeinschoner und Trinkflasche mitbringen.', e_today, u_trainer),
    (demo_id('ev:next'), our_team, 'spiel', 'Auswärts bei HFC Bürgel 2', ((today + 1)::timestamp + time '18:00') at time zone 'Europe/Berlin', null,
     ((today + 1)::timestamp + time '17:15') at time zone 'Europe/Berlin', 'Sportplatz Bürgel', 'Offenbach-Bürgel', 'Treffpunkt 17:15 Uhr am Sportplatz Bürgel. Wer mitfährt, startet bei der jeweiligen Fahrgemeinschaft.', null, u_trainer),
    (demo_id('ev:tr2'), our_team, 'training', 'Training', ((today + 3)::timestamp + time '17:30') at time zone 'Europe/Berlin', ((today + 3)::timestamp + time '19:00') at time zone 'Europe/Berlin',
     null, 'Sportplatz Mühlheim, Kunstrasen', 'Dietesheimer Straße, 63165 Mühlheim am Main', null, null, u_trainer),
    (demo_id('ev:fest'), our_team, 'sonstiges', 'Weihnachtsfeier mit Eltern', ((today + 12)::timestamp + time '16:00') at time zone 'Europe/Berlin', null, null,
     'Vereinsheim KV Mühlheim', null, 'Jede Familie bringt etwas fürs Buffet mit 🎄', null, u_trainer);
  update matches set fussballde_id = null where id = demo_id('m:next');
  update events set match_id = demo_id('m:next') where id = demo_id('ev:next');
  -- Zu-/Absagen der Dummy-Familien
  insert into event_responses (event_id, player_id, status, note, responded_by, present)
  select ev.id, m.player_id,
         case when (abs(hashtext(ev.id::text || m.player_id::text)) % 10) < 7 then 'zugesagt' when (abs(hashtext(ev.id::text || m.player_id::text)) % 10) < 9 then 'abgesagt' else 'vielleicht' end,
         case when (abs(hashtext(ev.id::text || m.player_id::text)) % 10) = 7 then 'krank' when (abs(hashtext(ev.id::text || m.player_id::text)) % 10) = 8 then 'Familienfeier' end,
         p.guardian_user_id, null
    from events ev join team_members m on m.team_id = ev.team_id and m.status = 'approved' join players p on p.id = m.player_id
   where ev.team_id = our_team and m.player_id <> leo and ev.id in (demo_id('ev:today'), demo_id('ev:next'), demo_id('ev:tr2'));
  insert into event_responses (event_id, player_id, status, responded_by) values (demo_id('ev:today'), leo, 'zugesagt', u_kind);
  -- Fahrgemeinschaften zum Auswärtsspiel
  insert into rides (id, event_id, driver_user_id, direction, seats, from_text, departs_at, note) values
    (demo_id('ride:1'), demo_id('ev:next'), u_eltern, 'beide', 3, 'Parkplatz Rewe Mühlheim', ((today + 1)::timestamp + time '16:55') at time zone 'Europe/Berlin', 'Kindersitze vorhanden'),
    (demo_id('ride:2'), demo_id('ev:next'), demo_id('u:dummy:5:3'), 'hin', 4, 'Vereinsheim', ((today + 1)::timestamp + time '17:00') at time zone 'Europe/Berlin', null);
  insert into ride_passengers (ride_id, player_id, added_by) values
    (demo_id('ride:1'), leo, u_eltern), (demo_id('ride:1'), demo_id('p:5:2'), demo_id('u:dummy:5:2')), (demo_id('ride:2'), demo_id('p:5:3'), demo_id('u:dummy:5:3'));
  -- Trainingsplan fürs heutige Training (für Familien sichtbar)
  insert into training_plans (team_id, event_id, title, focus, items, shared_with_team, created_by) values
    (our_team, demo_id('ev:today'), 'Passen in die Tiefe', 'Schneller Pass in den freien Raum',
     '[{"title":"Aufwärmen mit Ball","minutes":12},{"exercise_id":"wandpass","title":"Wandpass","minutes":15},{"exercise_id":"torwart-fangen","title":"Torwart-Block: Bälle fangen","minutes":15,"note":"parallel für die Torhüter"},{"exercise_id":"rondo","title":"Rondo 4 gegen 2","minutes":15,"note":"zwei Kontakte"},{"title":"Trinkpause","minutes":3},{"title":"Abschlussspiel","minutes":30}]'::jsonb,
     true, u_trainer);
  insert into custom_drills (club_id, title, category, minutes, description, created_by) values
    (our_club, 'Tor-Rondo 5 gegen 3', 'sonstiges', 15, 'Fünf Außen, drei in der Mitte. Nach 8 Pässen Abschluss aufs Minitor.', u_trainer);
  -- Trainer-Notizen zu Leo
  insert into player_notes (player_id, team_id, author_user_id, visibility, topic, body, created_at) values
    (leo, our_team, u_trainer, 'eltern', 'stärke', 'Leo hat beim 3:3 richtig Verantwortung übernommen – Tor und Vorlage. Weiter so!', now() - interval '2 days'),
    (leo, our_team, u_trainer, 'trainerteam', 'entwicklung', 'Schwacher Fuß noch zögerlich. In den nächsten Wochen gezielt Wandpass links.', now() - interval '5 days'),
    (leo, our_team, u_trainer, 'privat', 'gespräch', 'Mit Leo über Position Zentrum vs. Flügel sprechen.', now() - interval '1 day');
  -- Teamkasse und Beiträge
  -- Stand der echten Beitragsliste (17.10.2026): 10 € pro Monat, Aug.–Nov. = 40 €; alle bezahlt außer Finn K. (20 € offen)
  insert into team_fees (id, team_id, title, amount_cents, due_on, created_by) values (demo_id('fee:saison'), our_team, 'Beitrag August–November (4 × 10 €)', 4000, date '2026-11-30', u_trainer);
  insert into fee_dues (fee_id, player_id, paid_at, marked_by, parent_says_paid_at)
  select demo_id('fee:saison'), m.player_id,
         case when m.player_id <> leo and p.nickname <> 'Finn K.' then timestamptz '2026-10-17 12:00+02' end,
         case when m.player_id <> leo and p.nickname <> 'Finn K.' then u_trainer end,
         null
    from team_members m join players p on p.id = m.player_id where m.team_id = our_team and m.status = 'approved';
  -- Beiträge: Geschwister zahlen gemeinsam 60 € (je Kind 30 €)
  insert into team_cash (team_id, kind, title, amount_cents, booked_on, fee_due_id, created_by)
  select our_team, 'einnahme', 'Beitrag Aug.–Nov. – ' || p.nickname, case when p.nickname in ('Mert Ü.','Emir Ü.','Noah K.','Nafees A.') then 3000 else 4000 end,
         date '2026-10-17', d.id, u_trainer
    from fee_dues d join players p on p.id = d.player_id where d.fee_id = demo_id('fee:saison') and d.paid_at is not null;
  -- Sonstige Einnahmen, Erstattungen und Ausgaben laut Kassenbuch (Kassenstand 17.10.2026: 381,92 €)
  insert into team_cash (team_id, kind, title, amount_cents, booked_on, created_by) values
    (our_team, 'einnahme', 'Verkauf', 10300, date '2026-08-30', u_trainer),
    (our_team, 'einnahme', 'Verkauf', 9061, date '2026-09-13', u_trainer),
    (our_team, 'einnahme', 'Spende eines Elternteils für die Kasse', 2000, date '2026-09-26', u_trainer),
    (our_team, 'einnahme', 'Verkauf', 10500, date '2026-09-27', u_trainer),
    (our_team, 'einnahme', 'Verkauf', 10800, date '2026-09-29', u_trainer),
    (our_team, 'einnahme', 'Startgeld Turnier am 18.10.2026', 8000, date '2026-10-01', u_trainer),
    (our_team, 'einnahme', 'Verkauf', 8400, date '2026-10-04', u_trainer),
    (our_team, 'einnahme', 'Verkauf', 9000, date '2026-10-11', u_trainer),
    (our_team, 'einnahme', 'Startgeld Turnier 18.10.2026 (3 × 40 €)', 12000, date '2026-10-11', u_trainer),
    (our_team, 'einnahme', 'Startgeld Turnier am 18.10.2026', 4000, date '2026-10-15', u_trainer),
    (our_team, 'einnahme', 'Erstattung Schiedsrichterkosten', 8040, date '2026-09-01', u_trainer),
    (our_team, 'einnahme', 'Erstattung Schiedsrichterkosten', 6400, date '2026-09-11', u_trainer),
    (our_team, 'einnahme', 'Erstattung Schiedsrichterkosten', 19260, date '2026-10-11', u_trainer),
    (our_team, 'einnahme', 'Beitrag Aug. + Sep. – Finn K. (Teilzahlung)', 2000, date '2026-09-30', u_trainer),
    (our_team, 'ausgabe', 'Schiedsrichter', 2700, date '2026-08-19', u_trainer),
    (our_team, 'ausgabe', 'Schiedsrichter', 2700, date '2026-08-21', u_trainer),
    (our_team, 'ausgabe', 'Kickers-Spiel Stadion – Getränke für Kinder', 5500, date '2026-08-22', u_trainer),
    (our_team, 'ausgabe', 'Gebrauchte Sitzbank für Kinder', 5000, date '2026-08-26', u_trainer),
    (our_team, 'ausgabe', 'Schiedsrichter', 2700, date '2026-08-26', u_trainer),
    (our_team, 'ausgabe', 'Trinkgeld', 300, date '2026-08-26', u_trainer),
    (our_team, 'ausgabe', 'Schiedsrichter', 3100, date '2026-08-29', u_trainer),
    (our_team, 'ausgabe', 'Schiedsrichter', 3300, date '2026-08-30', u_trainer),
    (our_team, 'ausgabe', 'Bälle (sportdeal24)', 9354, date '2026-09-04', u_trainer),
    (our_team, 'ausgabe', 'Stadion – Getränke für Kinder', 3895, date '2026-09-08', u_trainer),
    (our_team, 'ausgabe', 'Geldkassette & Handmixer', 1794, date '2026-09-09', u_trainer),
    (our_team, 'ausgabe', 'Schiedsrichter (Freundschaftsspiel)', 3240, date '2026-09-12', u_trainer),
    (our_team, 'ausgabe', 'Trinkgeld', 10, date '2026-09-12', u_trainer),
    (our_team, 'ausgabe', 'Schiedsrichter', 3000, date '2026-09-13', u_trainer),
    (our_team, 'ausgabe', 'Startgeld Turnier Bieber', 4000, date '2026-09-15', u_trainer),
    (our_team, 'ausgabe', 'Trainer-Weihnachtsgeschenk (Hoodie)', 4950, date '2026-09-17', u_trainer),
    (our_team, 'ausgabe', 'Wertmarken für den Verkauf', 2798, date '2026-09-18', u_trainer),
    (our_team, 'ausgabe', 'Schiedsrichter', 3100, date '2026-09-19', u_trainer),
    (our_team, 'ausgabe', 'Trinkgeld', 100, date '2026-09-19', u_trainer),
    (our_team, 'ausgabe', 'Döner essen mit der Mannschaft (14 × 7 €)', 9800, date '2026-09-20', u_trainer),
    (our_team, 'ausgabe', 'Soccerhalle', 9000, date '2026-09-25', u_trainer),
    (our_team, 'ausgabe', 'Stadion – Getränke für Kinder', 5000, date '2026-09-26', u_trainer),
    (our_team, 'ausgabe', 'Schiedsrichter + Trinkgeld', 3000, date '2026-09-26', u_trainer),
    (our_team, 'ausgabe', 'Schiedsrichter', 4000, date '2026-09-27', u_trainer),
    (our_team, 'ausgabe', 'Schiedsrichter', 3240, date '2026-09-29', u_trainer),
    (our_team, 'ausgabe', 'Einkauf Verkauf Turnier 18.10.', 15000, date '2026-10-02', u_trainer),
    (our_team, 'ausgabe', 'Schiedsrichter + Pfand', 2700, date '2026-10-04', u_trainer),
    (our_team, 'ausgabe', 'Schiedsrichter + Trinkgeld', 4000, date '2026-10-11', u_trainer),
    (our_team, 'ausgabe', 'Turnier Auheim 04./05.01.2027 (D1 und D2)', 7000, date '2026-10-13', u_trainer),
    (our_team, 'ausgabe', 'Einkauf Verkauf Turnier 18.10.', 22501, date '2026-10-14', u_trainer),
    (our_team, 'ausgabe', 'Schiedsrichter + Trinkgeld', 3000, date '2026-10-15', u_trainer),
    (our_team, 'ausgabe', 'Quittungsblock', 435, date '2026-10-15', u_trainer),
    (our_team, 'ausgabe', 'Pokale mit Gravur (1.–3. Platz) Turnier', 4485, date '2026-10-15', u_trainer),
    (our_team, 'ausgabe', 'Medaillen für 150 Kinder Turnier', 2994, date '2026-10-15', u_trainer),
    (our_team, 'ausgabe', 'Weitere Pokale für die Siegerehrung', 2898, date '2026-10-15', u_trainer),
    (our_team, 'ausgabe', 'Rückerstattung Startgeld Turnier 18.10. (Verein zurückgetreten)', 4000, date '2026-10-16', u_trainer),
    (our_team, 'ausgabe', 'Alufolien (3 Stück) für den Verkauf', 975, date '2026-10-17', u_trainer);

  -- ───── Spieler-Wünsche ─────
  -- Lob und Tipps an Leo
  update ratings set praise_code = (array['lob_pass','lob_kampf','lob_team','lob_dribbling'])[1 + abs(hashtext(id::text)) % 4],
                     tip_code = case when abs(hashtext(id::text)) % 3 = 0 then (array['tipp_schwach','tipp_kopf','tipp_abspiel'])[1 + abs(hashtext(id::text)) % 3] end
   where rated_player_id = leo and rater_role in ('mitspieler', 'trainer');
  -- Spieler des Spiels: Leo im Spiel gegen Sprendlingen
  insert into mvp_votes (encounter_id, team_id, voter_key, voter_user_id, candidate_player_id)
  select e_spiel, our_team, m.player_id, p.guardian_user_id, case when abs(hashtext(m.player_id::text)) % 4 = 0 then demo_id('p:5:2') else leo end
    from team_members m join players p on p.id = m.player_id where m.team_id = our_team and m.status = 'approved' and m.player_id <> leo;
  insert into mvp_votes (encounter_id, team_id, voter_key, voter_user_id, candidate_player_id) values (e_spiel, our_team, u_trainer, u_trainer, leo);
  -- Kartendesign und Stufe
  update players set card_style = 'retro', last_tier = 'gold' where id = leo;
  -- Highlight-Videos: eines freigegeben, eines wartet auf die Eltern
  insert into player_videos (player_id, url, title, added_by, approved_at, approved_by, created_at) values
    (leo, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'Mein Tor gegen Sprendlingen (Demo-Link)', u_kind, now() - interval '2 days', u_eltern, now() - interval '3 days'),
    (leo, 'https://youtu.be/demo-dribbling', 'Dribbling im Training (Demo-Link)', u_kind, null, null, now() - interval '4 hours');
  -- Helles Redesign (0043): Team-Weg und Karten-Aufstiege
  if to_regproc('demo_seed_redesign') is not null then perform demo_seed_redesign(our_team, u_trainer); end if;
  -- Spiel-Feedback (0045): feste Test-Anfrage, Antworten überstehen den Reset
  if to_regproc('demo_seed_feedback') is not null then perform demo_seed_feedback(our_team, u_trainer); end if;
end $$;

-- ───────────────────────── Zurücksetzen ─────────────────────────
create or replace function demo_reset() returns void
language plpgsql security definer set search_path = public as $$
declare
  data_tables text[] := array['admin_invites','ads','audit_log','challenge_claims','challenge_participants','challenges','club_licenses','club_memberships',
    'clubs','confirmations','diary_entries','encounters','exercise_entries','import_fussballde','landing_pages','league_tables','match_appearances','matches',
    'news','org_admins','parent_requests','partners','payment_orders','peer_ratings','player_club_history','players','points_ledger','ratings','redemptions',
    'sponsor_listings','sponsor_offers','subscriptions','sync_runs','team_members','team_staff','teams','trainer_ratings','voucher_codes','vouchers',
    'redemption_requests','push_subscriptions','ride_passengers','rides','event_responses','training_plans','events','custom_drills','player_notes',
    'team_cash','fee_dues','team_fees','team_goals','mvp_votes','player_videos','nudges','self_checks'];
  t text;
begin
  -- Nur Tabellen, die es gibt
  data_tables := array(select x from unnest(data_tables) x where to_regclass('public.' || x) is not null);
  -- cascade: neue Tabellen mit Verweis auf Spieler/Teams blockieren den nächtlichen Reset nicht
  execute 'truncate table ' || array_to_string(data_tables, ', ') || ' restart identity cascade';
  -- Verweise der Struktur auf Konten lösen, dann alle fremden Konten entfernen (Betreiber-Konten bleiben)
  update org_units set created_by = null where created_by is not null;
  update staffeln set created_by = null where created_by is not null;
  alter table profiles disable trigger profiles_no_delete;
  delete from profiles where id not in (select id from demo_accounts())
     and id not in (select u.id from auth.users u where u.email in (select email from demo_keep_accounts));
  delete from auth.users where email not in (select email from demo_keep_accounts) and id not in (select id from demo_accounts());
  alter table profiles enable trigger profiles_no_delete;
  -- Betreiber-Konten: Rolle/Modus zurücksetzen bleibt aus, nur Daten waren betroffen
  foreach t in array array['players','exercise_entries','team_members','matches','match_appearances','teams','clubs','team_staff','club_memberships',
                           'encounters','ratings','points_ledger','landing_pages','partners','vouchers','redemptions','sponsor_listings','sponsor_offers','news',
                           'org_admins','league_tables','subscriptions','redemption_requests'] loop
    if to_regclass('public.' || t) is not null then execute format('alter table %I disable trigger user', t); end if;
  end loop;
  perform demo_seed();
  -- Betreiber-Konten haben nach dem Reset keine Kinder mehr: Super-Admins starten in der Verwaltung
  update profiles set app_mode = 'admin'
   where role = 'platform_admin' and email in (select email from demo_keep_accounts) and coalesce(app_mode, '') <> 'admin';
  foreach t in array array['players','exercise_entries','team_members','matches','match_appearances','teams','clubs','team_staff','club_memberships',
                           'encounters','ratings','points_ledger','landing_pages','partners','vouchers','redemptions','sponsor_listings','sponsor_offers','news',
                           'org_admins','league_tables','subscriptions','redemption_requests'] loop
    if to_regclass('public.' || t) is not null then execute format('alter table %I enable trigger user', t); end if;
  end loop;
end $$;

-- Nachtlauf: Cron läuft in UTC; nur ausführen, wenn es in Deutschland 0 Uhr ist (Sommer-/Winterzeit)
create or replace function demo_reset_nightly() returns void
language plpgsql security definer set search_path = public as $$
begin
  if extract(hour from (now() at time zone 'Europe/Berlin')) = 0 then
    perform demo_reset();
  end if;
end $$;

revoke execute on function demo_id(text), demo_accounts(), demo_ensure_user(uuid, text, text), demo_seed(), demo_reset(), demo_reset_nightly()
  from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname = 'go4pro-demo-reset';
select cron.schedule('go4pro-demo-reset', '1 22,23 * * *', 'select public.demo_reset_nightly()');
