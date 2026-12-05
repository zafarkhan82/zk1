-- Go4Pro 0029: Korrekturen aus den Rollen-Tests (Partner/Admin, Kind, Eltern, Trainer).

-- ───────────── Partner / Gutscheine ─────────────
alter table partners drop constraint if exists partners_website_check;
alter table partners add constraint partners_website_check
  check (website is null or (length(website) <= 200 and website ~ '^https://[A-Za-z0-9.-]+\.[A-Za-z]{2,}(/[^\s"''<>]*)?$'));
alter table partners drop constraint if exists partners_logo_check;
alter table partners add constraint partners_logo_check
  check (logo is null or (length(logo) <= 40000 and logo ~ '^data:image/(png|jpeg|webp);base64,'));
alter table vouchers drop constraint if exists vouchers_shared_code_check;
alter table vouchers add constraint vouchers_shared_code_check check (shared_code is null or length(shared_code) between 3 and 60);
alter table partners add column if not exists review_note text check (review_note is null or length(review_note) <= 300);

drop trigger if exists partners_audit on partners;
create trigger partners_audit after insert or update on partners for each row execute function audit_trigger();
drop trigger if exists vouchers_audit on vouchers;
create trigger vouchers_audit after insert or update on vouchers for each row execute function audit_trigger();

create or replace function register_partner(p_name text, p_category text, p_description text, p_website text, p_email text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  pid uuid;
begin
  if auth.uid() is null then raise exception 'Bitte anmelden.'; end if;
  perform pg_advisory_xact_lock(hashtext('partner:' || auth.uid()::text));
  if (select count(*) from partners where owner_user_id = auth.uid()) >= 5 then raise exception 'Höchstens 5 Partner pro Konto.'; end if;
  if length(trim(coalesce(p_name, ''))) < 2 then raise exception 'Bitte einen Namen angeben.'; end if;
  if nullif(trim(p_website), '') is not null and trim(p_website) !~ '^https://[A-Za-z0-9.-]+\.[A-Za-z]{2,}(/[^\s"''<>]*)?$' then
    raise exception 'Bitte eine gültige Website mit https:// angeben.';
  end if;
  insert into partners (name, category, description, website, contact_email, owner_user_id)
  values (trim(p_name), coalesce(p_category, 'sport'), coalesce(trim(p_description), ''), nullif(trim(p_website), ''), trim(p_email), auth.uid())
  returning id into pid;
  return pid;
end $$;

create or replace function set_partner_logo(p_partner uuid, p_data text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from partners where id = p_partner and owner_user_id = auth.uid()) then raise exception 'Keine Berechtigung.'; end if;
  if nullif(p_data, '') is not null and (length(p_data) > 40000 or p_data !~ '^data:image/(png|jpeg|webp);base64,') then
    raise exception 'Das Logo ist zu groß oder kein Bild (PNG, JPG).';
  end if;
  update partners set logo = nullif(p_data, '') where id = p_partner;
end $$;

create or replace function admin_partners() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when is_platform_admin() then coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id, 'name', p.name, 'category', p.category, 'description', p.description, 'website', p.website, 'logo', p.logo,
    'email', p.contact_email, 'status', p.status, 'owner', pr.email, 'created_at', p.created_at, 'note', p.review_note,
    'vouchers', (select count(*) from vouchers v where v.partner_id = p.id),
    'voucher_list', (select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'title', v.title, 'description', v.description,
                       'points_cost', v.points_cost, 'active', v.active) order by v.created_at desc), '[]'::jsonb) from vouchers v where v.partner_id = p.id))
    order by p.status = 'pending' desc, p.created_at desc), '[]'::jsonb) end
    from partners p join profiles pr on pr.id = p.owner_user_id;
$$;

-- Sperren/Ablehnen mit Grund; offene Sponsoring-Angebote des Partners werden abgelehnt
drop function if exists review_partner(uuid, boolean);
create or replace function review_partner(p_partner uuid, p_accept boolean, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_platform_admin() then raise exception 'Partner gibt Go4Pro frei.'; end if;
  update partners set status = case when p_accept then 'approved'::approval_status else 'rejected'::approval_status end,
                      approved_by = auth.uid(), review_note = nullif(trim(p_note), '')
   where id = p_partner;
  if not found then raise exception 'Partner nicht gefunden.'; end if;
  if not p_accept then
    update sponsor_offers set status = 'abgelehnt', answered_at = now() where partner_id = p_partner and status = 'offen';
  end if;
end $$;

-- Admin kann einzelne Gutscheine pausieren
create or replace function admin_set_voucher_active(p_voucher uuid, p_active boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_platform_admin() then raise exception 'Nur Go4Pro-Admins.'; end if;
  update vouchers set active = p_active where id = p_voucher;
  if not found then raise exception 'Gutschein nicht gefunden.'; end if;
end $$;

create or replace function my_partners() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id, 'name', p.name, 'category', p.category, 'description', p.description, 'website', p.website, 'logo', p.logo,
    'email', p.contact_email, 'status', p.status, 'note', p.review_note,
    'vouchers', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', v.id, 'title', v.title, 'description', v.description, 'points_cost', v.points_cost, 'shared_code', v.shared_code,
        'uses_pool', v.uses_pool, 'stock', v.stock, 'valid_until', v.valid_until, 'active', v.active,
        'redeemed', (select count(*) from redemptions r where r.voucher_id = v.id),
        'codes_left', (select count(*) from voucher_codes c where c.voucher_id = v.id and c.redemption_id is null)) order by v.created_at desc), '[]'::jsonb)
        from vouchers v where v.partner_id = p.id)) order by p.created_at), '[]'::jsonb)
    from partners p where p.owner_user_id = auth.uid();
$$;

-- Gutschein anlegen/ändern in einem Schritt, Einzel-Codes direkt mit
drop function if exists save_voucher(uuid, uuid, text, text, int, text, boolean, int, date, boolean);
create or replace function save_voucher(p_id uuid, p_partner uuid, p_title text, p_description text, p_points int, p_shared_code text,
                                        p_uses_pool boolean, p_stock int, p_valid_until date, p_active boolean, p_codes text[] default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  vid uuid := p_id;
  pool boolean := coalesce(p_uses_pool, false);
begin
  if not exists (select 1 from partners where id = p_partner and owner_user_id = auth.uid() and status = 'approved') then
    raise exception 'Gutscheine können freigegebene Partner anlegen.';
  end if;
  if length(trim(coalesce(p_title, ''))) < 2 then raise exception 'Bitte einen Titel angeben.'; end if;
  if p_points is null or p_points < 50 or p_points > 100000 then raise exception 'Der Preis muss zwischen 50 und 100.000 Punkten liegen.'; end if;
  if p_stock is not null and p_stock < 0 then raise exception 'Die Anzahl darf nicht negativ sein.'; end if;
  if p_valid_until is not null and p_valid_until < current_date then raise exception 'Das Ablaufdatum liegt in der Vergangenheit.'; end if;
  if not pool and length(trim(coalesce(p_shared_code, ''))) not between 3 and 60 then
    raise exception 'Bitte einen Gutschein-Code (3–60 Zeichen) angeben oder Einzel-Codes verwenden.';
  end if;
  if vid is null then
    if pool and coalesce(array_length(p_codes, 1), 0) = 0 then raise exception 'Bitte mindestens einen Einzel-Code angeben.'; end if;
    insert into vouchers (partner_id, title, description, points_cost, shared_code, uses_pool, stock, valid_until, active)
    values (p_partner, trim(p_title), coalesce(trim(p_description), ''), p_points, case when pool then null else trim(p_shared_code) end, pool,
            case when pool then null else p_stock end, p_valid_until, coalesce(p_active, true))
    returning id into vid;
  else
    update vouchers set title = trim(p_title), description = coalesce(trim(p_description), ''), points_cost = p_points,
                        shared_code = case when pool then null else trim(p_shared_code) end, uses_pool = pool,
                        stock = case when pool then null else p_stock end, valid_until = p_valid_until, active = coalesce(p_active, true)
     where id = vid and partner_id = p_partner;
    if not found then raise exception 'Gutschein nicht gefunden.'; end if;
  end if;
  if pool and p_codes is not null then
    insert into voucher_codes (voucher_id, code)
    select distinct vid, trim(c) from unnest(p_codes) c where length(trim(c)) between 3 and 60
    on conflict do nothing;
  end if;
  return vid;
end $$;

create or replace function add_voucher_codes(p_voucher uuid, p_codes text[]) returns int
language plpgsql security definer set search_path = public as $$
declare
  n int;
begin
  if not exists (select 1 from vouchers v join partners p on p.id = v.partner_id
                  where v.id = p_voucher and p.owner_user_id = auth.uid() and p.status = 'approved' and v.uses_pool) then
    raise exception 'Keine Berechtigung oder kein Gutschein mit Einzel-Codes.';
  end if;
  insert into voucher_codes (voucher_id, code)
  select distinct p_voucher, trim(c) from unnest(p_codes) c where length(trim(c)) between 3 and 60
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- Einlösen: Punktekonto sperren (gleichzeitige Einlösungen verschiedener Gutscheine), nie unter 0
create or replace function redeem_voucher(p_voucher uuid, p_player uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v vouchers;
  bal int;
  code_ text;
  cid uuid;
  rid uuid := gen_random_uuid();
begin
  if auth.uid() is null then raise exception 'Bitte anmelden.'; end if;
  if p_player is not null and not is_player_owner(p_player) then raise exception 'Keine Berechtigung.'; end if;
  perform pg_advisory_xact_lock(hashtext('points:' || coalesce(p_player, auth.uid())::text));
  select * into v from vouchers where id = p_voucher and active and (valid_until is null or valid_until >= current_date) for update;
  if not found or not exists (select 1 from partners where id = v.partner_id and status = 'approved') then
    raise exception 'Dieser Gutschein ist nicht mehr verfügbar.';
  end if;
  bal := points_balance(p_player, auth.uid());
  if bal < v.points_cost then raise exception 'Dafür fehlen dir noch % Punkte.', v.points_cost - bal; end if;
  if v.uses_pool then
    select id, code into cid, code_ from voucher_codes where voucher_id = v.id and redemption_id is null limit 1 for update skip locked;
    if cid is null then raise exception 'Leider sind alle Codes vergeben.'; end if;
    update voucher_codes set redemption_id = rid where id = cid;
  else
    if v.stock is not null and (select count(*) from redemptions where voucher_id = v.id) >= v.stock then
      raise exception 'Leider sind alle Gutscheine vergeben.';
    end if;
    code_ := v.shared_code;
  end if;
  insert into redemptions (id, voucher_id, player_id, user_id, points, code) values (rid, v.id, p_player, auth.uid(), v.points_cost, code_);
  insert into points_ledger (player_id, user_id, amount, reason, ref_id)
  values (p_player, case when p_player is null then auth.uid() end, -v.points_cost, 'Gutschein: ' || v.title, rid);
  if points_balance(p_player, auth.uid()) < 0 then raise exception 'Nicht genug Punkte.'; end if;
  return jsonb_build_object('code', code_, 'points', v.points_cost);
end $$;

-- Eingelöste Codes: für ein Kind sehen Eltern und Kind dieselben
create or replace function my_redemptions(p_player uuid default null) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('code', r.code, 'points', r.points, 'at', r.created_at, 'title', v.title, 'partner', p.name,
                                               'website', p.website) order by r.created_at desc), '[]'::jsonb)
    from redemptions r join vouchers v on v.id = r.voucher_id join partners p on p.id = v.partner_id
   where (p_player is not null and r.player_id = p_player and is_player_owner(p_player))
      or (p_player is null and r.player_id is null and r.user_id = auth.uid());
$$;

-- ───────────── Sponsoring-Börse ─────────────
create unique index if not exists sponsor_offer_once on sponsor_offers (listing_id, partner_id) where status = 'offen';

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
    'offered', exists (select 1 from sponsor_offers o join partners pa on pa.id = o.partner_id
                        where o.listing_id = l.id and pa.owner_user_id = auth.uid() and o.status = 'offen')) order by l.created_at desc), '[]'::jsonb)
    from sponsor_listings l
   where l.status = 'aktiv' and auth.uid() is not null
     and (l.created_by = auth.uid() or is_platform_admin()
          or exists (select 1 from partners where owner_user_id = auth.uid() and status = 'approved'));
$$;

create or replace function make_sponsor_offer(p_listing uuid, p_partner uuid, p_message text, p_amount int) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  oid uuid;
begin
  if not exists (select 1 from partners where id = p_partner and owner_user_id = auth.uid() and status = 'approved') then
    raise exception 'Angebote können freigegebene Partner machen.';
  end if;
  if not exists (select 1 from sponsor_listings where id = p_listing and status = 'aktiv') then raise exception 'Gesuch nicht mehr aktiv.'; end if;
  if exists (select 1 from sponsor_listings where id = p_listing and created_by = auth.uid()) then raise exception 'Kein Angebot auf das eigene Gesuch.'; end if;
  if length(trim(coalesce(p_message, ''))) < 10 then raise exception 'Bitte beschreibe dein Angebot (mind. 10 Zeichen).'; end if;
  if p_amount is not null and p_amount < 0 then raise exception 'Der Betrag darf nicht negativ sein.'; end if;
  insert into sponsor_offers (listing_id, partner_id, message, amount) values (p_listing, p_partner, trim(p_message), p_amount)
  returning id into oid;
  return oid;
exception when unique_violation then
  raise exception 'Du hast für dieses Gesuch schon ein offenes Angebot.';
end $$;

create or replace function my_sponsor_listings() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', l.id, 'kind', l.kind, 'title', l.title, 'status', l.status, 'at', l.created_at,
    'offers', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'partner', p.name, 'logo', p.logo, 'website', p.website,
                 'email', case when o.status = 'angenommen' then p.contact_email end, 'message', o.message, 'amount', o.amount,
                 'status', o.status, 'at', o.created_at) order by o.created_at desc), '[]'::jsonb)
                 from sponsor_offers o join partners p on p.id = o.partner_id where o.listing_id = l.id and p.status = 'approved')) order by l.created_at desc), '[]'::jsonb)
    from sponsor_listings l where l.created_by = auth.uid();
$$;

create or replace function respond_sponsor_offer(p_offer uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update sponsor_offers o set status = case when p_accept then 'angenommen' else 'abgelehnt' end, answered_at = now()
    from sponsor_listings l, partners p
   where o.id = p_offer and l.id = o.listing_id and p.id = o.partner_id
     and l.created_by = auth.uid() and o.status = 'offen' and p.status = 'approved';
  if not found then raise exception 'Dieses Angebot kann nicht mehr beantwortet werden.'; end if;
end $$;

create or replace function partner_offers(p_partner uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'listing', l.title, 'status', o.status, 'amount', o.amount, 'at', o.created_at,
           'contact', case when o.status = 'angenommen' and p.status = 'approved' then (select email from profiles where id = l.created_by) end)
           order by o.created_at desc), '[]'::jsonb)
    from sponsor_offers o join sponsor_listings l on l.id = o.listing_id join partners p on p.id = o.partner_id
   where o.partner_id = p_partner and p.owner_user_id = auth.uid();
$$;

-- Härtung: kein TRUNCATE/TRIGGER/REFERENCES für API-Rollen
revoke truncate, trigger, references on partners, vouchers, voucher_codes, redemptions, sponsor_listings, sponsor_offers, landing_pages,
  points_ledger, ratings, encounters from anon, authenticated;

revoke execute on function register_partner(text, text, text, text, text), set_partner_logo(uuid, text), admin_partners(),
  review_partner(uuid, boolean, text), admin_set_voucher_active(uuid, boolean), my_partners(),
  save_voucher(uuid, uuid, text, text, int, text, boolean, int, date, boolean, text[]), add_voucher_codes(uuid, text[]),
  redeem_voucher(uuid, uuid), my_redemptions(uuid), sponsor_board(), make_sponsor_offer(uuid, uuid, text, int),
  my_sponsor_listings(), respond_sponsor_offer(uuid, boolean), partner_offers(uuid) from public, anon;
grant execute on function register_partner(text, text, text, text, text), set_partner_logo(uuid, text), admin_partners(),
  review_partner(uuid, boolean, text), admin_set_voucher_active(uuid, boolean), my_partners(),
  save_voucher(uuid, uuid, text, text, int, text, boolean, int, date, boolean, text[]), add_voucher_codes(uuid, text[]),
  redeem_voucher(uuid, uuid), my_redemptions(uuid), sponsor_board(), make_sponsor_offer(uuid, uuid, text, int),
  my_sponsor_listings(), respond_sponsor_offer(uuid, boolean), partner_offers(uuid) to authenticated;


-- ───────────── Begegnungen / Bewertungen (Trainer-Test) ─────────────
-- Einheitliches „heute“ in deutscher Zeit (Server rechnet in UTC)
create or replace function go_today() returns date language sql stable as $$ select (now() at time zone 'Europe/Berlin')::date $$;

-- Gegner nur aus den vorgeschlagenen Teams (gleiche Altersklasse/Saison, gleiche Staffel oder Kreis); nur für eigenes Team abfragbar
create or replace function opponent_options(p_team uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when is_team_staff(p_team) or is_platform_admin() then
    coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'name', c.name || ' ' || o.name) order by c.name), '[]'::jsonb) end
    from teams t join clubs tc on tc.id = t.club_id
    join teams o on o.id <> t.id and o.active and o.age_group = t.age_group and o.season = t.season
    join clubs c on c.id = o.club_id
   where t.id = p_team and (o.staffel_id = t.staffel_id or c.kreis_id = tc.kreis_id);
$$;

create or replace function create_encounter(p_team uuid, p_kind text, p_title text, p_date date default null,
                                            p_opponent_team uuid default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  eid uuid;
  d date := coalesce(p_date, go_today());
  opp uuid := case when p_kind in ('spiel', 'turnier') then p_opponent_team end;
begin
  if not (is_team_staff(p_team) or is_platform_admin()) then raise exception 'Begegnungen legen Trainer*innen des Teams an.'; end if;
  if p_kind not in ('einzelaktion', 'training', 'spiel', 'turnier') then raise exception 'Unbekannte Art der Begegnung.'; end if;
  if length(trim(coalesce(p_title, ''))) < 2 then raise exception 'Bitte einen Titel mit mindestens 2 Zeichen angeben.'; end if;
  if d > go_today() or d < go_today() - 6 then raise exception 'Bitte ein Datum aus den letzten 7 Tagen wählen.'; end if;
  if opp is not null and not exists (
       select 1 from teams t join clubs tc on tc.id = t.club_id
         join teams o on o.id = opp and o.id <> t.id and o.active and o.age_group = t.age_group and o.season = t.season
         join clubs c on c.id = o.club_id
        where t.id = p_team and (o.staffel_id = t.staffel_id or c.kreis_id = tc.kreis_id)) then
    raise exception 'Dieses Gegnerteam kann nicht gewählt werden (andere Altersklasse oder Region).';
  end if;
  -- Gegen Aufblähen: pro Team, Tag und Art höchstens eine Begegnung (Einzelaktionen bis zu 3)
  if (select count(*) from encounters where team_id = p_team and occurred_on = d and kind = p_kind) >= (case when p_kind = 'einzelaktion' then 3 else 1 end) then
    raise exception 'Für diesen Tag gibt es schon eine Begegnung dieser Art. Bitte die vorhandene bewerten.';
  end if;
  if p_kind = 'spiel' and exists (select 1 from encounters where match_key is not null and occurred_on = d
                                   and (team_id = p_team or opponent_team_id = p_team)) then
    raise exception 'Dieses Spiel steht schon aus dem Spielplan unter Bewerten bereit.';
  end if;
  insert into encounters (kind, team_id, opponent_team_id, title, occurred_on, created_by)
  values (p_kind, p_team, opp, trim(p_title), d, auth.uid())
  returning id into eid;
  return eid;
end $$;

-- Ausblenden nur gemeldeter Bewertungen, einmalig
create or replace function hide_rating(p_rating uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from ratings where id = p_rating and (is_trainer_of(rated_player_id) or is_platform_admin())) then
    raise exception 'Ausblenden können Trainer*innen des Teams.';
  end if;
  update ratings set hidden_at = now(), hidden_by = auth.uid() where id = p_rating and reported_at is not null and hidden_at is null;
  if not found then raise exception 'Ausblenden geht nur bei gemeldeten Bewertungen.'; end if;
end $$;

create or replace function reported_ratings() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'rated', p.nickname, 'avg', r.avg_stars, 'role', r.rater_role,
           'rater', coalesce((select nickname from players where id = r.rater_player_id), (select display_name from profiles where id = r.rater_user_id)),
           'encounter', e.title, 'date', e.occurred_on, 'at', r.reported_at) order by r.reported_at desc), '[]'::jsonb)
    from ratings r join players p on p.id = r.rated_player_id join encounters e on e.id = r.encounter_id
   where r.reported_at is not null and r.hidden_at is null and (is_trainer_of(r.rated_player_id) or is_platform_admin());
$$;

-- Anzeigename selbst setzen (statt E-Mail-Präfix), sichtbar bei Bewertungen und Trainerseite
create or replace function set_display_name(p_name text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Bitte anmelden.'; end if;
  if length(trim(coalesce(p_name, ''))) not between 2 and 60 then raise exception 'Bitte einen Namen mit 2 bis 60 Zeichen angeben.'; end if;
  update profiles set display_name = trim(p_name) where id = auth.uid();
end $$;

create or replace function rating_inbox(p_player uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  tids uuid[];
  res jsonb;
begin
  if p_player is not null then
    if not is_player_owner(p_player) then raise exception 'Nur für eigene Spieler*innen.'; end if;
    tids := array(select team_id from team_members where player_id = p_player and status = 'approved' and to_date is null);
  else
    tids := array(select team_id from team_staff where user_id = auth.uid() and status = 'approved' and to_date is null
                  union select t.id from teams t where t.active and is_club_admin(t.club_id));
  end if;
  perform ensure_match_encounters(t) from unnest(tids) t;

  select coalesce(jsonb_agg(x order by x ->> 'date' desc, x ->> 'created' desc), '[]'::jsonb) into res from (
    select jsonb_build_object(
      'id', e.id, 'kind', e.kind, 'title', e.title, 'date', e.occurred_on, 'created', e.created_at,
      'team', (select c.name || ' ' || t.name from teams t join clubs c on c.id = t.club_id where t.id = e.team_id),
      'opponent', (select c.name || ' ' || t.name from teams t join clubs c on c.id = t.club_id where t.id = e.opponent_team_id),
      'open_until', e.occurred_on + 7,
      'targets', (select coalesce(jsonb_agg(jsonb_build_object(
                     'player_id', pa.player_id,
                     'nickname', case when rater_role_for(e.id, pa.player_id, p_player) = 'gegner' and not pa.consent then left(pa.nickname, 1) || '.' else pa.nickname end,
                     'avatar', case when rater_role_for(e.id, pa.player_id, p_player) = 'gegner' and not pa.consent then null else pa.avatar end,
                     'jersey', pa.jersey,
                     'role', rater_role_for(e.id, pa.player_id, p_player),
                     'categories', to_jsonb(rating_categories(rater_role_for(e.id, pa.player_id, p_player))),
                     'done', exists (select 1 from ratings r where r.encounter_id = e.id and r.rated_player_id = pa.player_id
                                       and coalesce(r.rater_player_id, r.rater_user_id) = coalesce(p_player, auth.uid())))
                   order by (rater_role_for(e.id, pa.player_id, p_player) = 'gegner'), pa.jersey nulls last, pa.nickname), '[]'::jsonb)
                    from (select x.*, (select public_consent_at is not null from players where id = x.player_id) as consent
                            from encounter_participants(e.id) x) pa
                   where rater_role_for(e.id, pa.player_id, p_player) is not null)) as x
      from encounters e
     where (e.team_id = any (tids) or e.opponent_team_id = any (tids))
       and e.occurred_on >= go_today() - 7 and e.occurred_on <= go_today()) q;
  return res;
end $$;

create or replace function submit_rating(p_encounter uuid, p_rated uuid, p_rater_player uuid, p_scores jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  e encounters;
  role text;
  cats text[];
  c text;
  v int;
  sum_ int := 0;
  n int := 0;
  rid uuid;
  today_count int;
  pts int := 0;
begin
  if auth.uid() is null then raise exception 'Bitte anmelden.'; end if;
  select * into e from encounters where id = p_encounter;
  if not found then raise exception 'Begegnung nicht gefunden.'; end if;
  if e.occurred_on < go_today() - 7 or e.occurred_on > go_today() then
    raise exception 'Bewerten geht bis 7 Tage nach der Begegnung.';
  end if;
  role := rater_role_for(p_encounter, p_rated, p_rater_player);
  if role is null then raise exception 'Du kannst diese*n Spieler*in in dieser Begegnung nicht bewerten.'; end if;
  cats := rating_categories(role);
  foreach c in array cats loop
    if coalesce(p_scores ->> c, '') !~ '^[1-6]$' then raise exception 'Bitte alle Kategorien mit 1 bis 6 Sternen bewerten.'; end if;
    v := (p_scores ->> c)::int;
    if v is null or v < 1 or v > 6 then raise exception 'Bitte alle Kategorien mit 1 bis 6 Sternen bewerten.'; end if;
    sum_ := sum_ + v;
    n := n + 1;
  end loop;

  insert into ratings (encounter_id, rated_player_id, rater_user_id, rater_player_id, rater_role,
                       technik, spielverstaendnis, athletik, einsatz, fairplay, teamgeist, avg_stars)
  values (p_encounter, p_rated, auth.uid(), p_rater_player, role,
          case when 'technik' = any (cats) then (p_scores ->> 'technik')::int end,
          case when 'spielverstaendnis' = any (cats) then (p_scores ->> 'spielverstaendnis')::int end,
          case when 'athletik' = any (cats) then (p_scores ->> 'athletik')::int end,
          case when 'einsatz' = any (cats) then (p_scores ->> 'einsatz')::int end,
          case when 'fairplay' = any (cats) then (p_scores ->> 'fairplay')::int end,
          case when 'teamgeist' = any (cats) then (p_scores ->> 'teamgeist')::int end,
          round(sum_::numeric / n, 2))
  returning id into rid;

  select count(*) into today_count from ratings
   where coalesce(rater_player_id, rater_user_id) = coalesce(p_rater_player, auth.uid()) and created_at > now() - interval '1 day';
  if today_count <= 10 then
    pts := 10;
    insert into points_ledger (player_id, user_id, amount, reason, ref_id)
    values (p_rater_player, case when p_rater_player is null then auth.uid() end, pts, 'Bewertung abgegeben', rid);
  end if;
  return jsonb_build_object('id', rid, 'points', pts);
exception when unique_violation then
  raise exception 'Du hast diese*n Spieler*in in dieser Begegnung schon bewertet.';
end $$;

revoke execute on function go_today() from public, anon;
grant execute on function go_today() to authenticated;
revoke execute on function opponent_options(uuid), create_encounter(uuid, text, text, date, uuid), hide_rating(uuid), reported_ratings(),
  set_display_name(text), rating_inbox(uuid), submit_rating(uuid, uuid, uuid, jsonb) from public, anon;
grant execute on function opponent_options(uuid), create_encounter(uuid, text, text, date, uuid), hide_rating(uuid), reported_ratings(),
  set_display_name(text), rating_inbox(uuid), submit_rating(uuid, uuid, uuid, jsonb) to authenticated;


-- ───────────── Kinderschutz (Kind- und Eltern-Test) ─────────────
-- Geburtsjahr und Nutzungs-Zustimmung: bei Kindern mit Elternkonto nur durch Eltern oder Go4Pro-Admin änderbar
create or replace function protect_birth_year() returns trigger
language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null and old.guardian_user_id is not null
     and (new.birth_year, new.usage_consent_at, new.landing_consent_at) is distinct from (old.birth_year, old.usage_consent_at, old.landing_consent_at)
     and auth.uid() is distinct from old.guardian_user_id and not is_platform_admin()
     and coalesce(current_setting('kick.anonymizing', true), '') <> 'on' then
    raise exception 'Jahrgang und Zustimmungen ändern deine Eltern.';
  end if;
  return new;
end $$;
revoke execute on function protect_birth_year() from public, anon, authenticated;

-- Eigene Zustimmung für die öffentliche Webseite (getrennt von Ranglisten)
alter table players add column if not exists landing_consent_at timestamptz;
drop trigger if exists players_protect_birth_year on players;
create trigger players_protect_birth_year before update on players for each row execute function protect_birth_year();

create or replace function set_landing_consent(p_player uuid, p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  pl players;
begin
  select * into pl from players where id = p_player;
  if not found or not is_player_owner(p_player) then raise exception 'Keine Berechtigung.'; end if;
  if pl.guardian_user_id is not null and pl.guardian_user_id <> auth.uid() then raise exception 'Darüber entscheiden deine Eltern.'; end if;
  update players set landing_consent_at = case when p_on then now() end where id = p_player;
  if not p_on then update landing_pages set published = false where player_id = p_player; end if;
end $$;

-- Ändert ein Kind mit Elternkonto seine Seite, geht sie offline, bis die Eltern sie wieder veröffentlichen
create or replace function landing_kid_edit() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.player_id is not null and auth.uid() is not null
     and exists (select 1 from players where id = new.player_id and guardian_user_id is not null and guardian_user_id <> auth.uid())
     and not is_platform_admin() then
    new.published := false;
  end if;
  return new;
end $$;
revoke execute on function landing_kid_edit() from public, anon, authenticated;
drop trigger if exists landing_kid_edit on landing_pages;
create trigger landing_kid_edit before insert or update on landing_pages for each row execute function landing_kid_edit();

create or replace function my_landing(p_player uuid default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  lp landing_pages;
  earned int;
begin
  if p_player is not null and not is_player_owner(p_player) then raise exception 'Keine Berechtigung.'; end if;
  if p_player is not null then select * into lp from landing_pages where player_id = p_player;
  else select * into lp from landing_pages where user_id = auth.uid() and kind = 'trainer'; end if;
  select coalesce(sum(amount) filter (where amount > 0), 0) into earned from points_ledger
   where (p_player is not null and player_id = p_player) or (p_player is null and user_id = auth.uid());
  return jsonb_build_object('page', case when lp.id is null then null else to_jsonb(lp) end, 'earned', earned,
                            'threshold', landing_threshold(), 'unlocked', earned >= landing_threshold(),
                            'needs_parent_consent', p_player is not null and (select landing_consent_at is null from players where id = p_player),
                            'consent_by', case when p_player is null then null
                                               when (select guardian_user_id is not null from players where id = p_player) then 'eltern' else 'selbst' end,
                            'can_publish', p_player is null or (select guardian_user_id is null or guardian_user_id = auth.uid() from players where id = p_player));
end $$;

create or replace function save_landing(p_player uuid, p_slug text, p_headline text, p_bio text, p_highlights text, p_video text, p_published boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  earned int;
  slug_ text := lower(trim(p_slug));
begin
  if p_player is not null and not is_player_owner(p_player) then raise exception 'Keine Berechtigung.'; end if;
  if p_player is null and auth.uid() is null then raise exception 'Bitte anmelden.'; end if;
  select coalesce(sum(amount) filter (where amount > 0), 0) into earned from points_ledger
   where (p_player is not null and player_id = p_player) or (p_player is null and user_id = auth.uid());
  if coalesce(p_published, false) and earned < landing_threshold() then
    raise exception 'Deine Seite kannst du ab % gesammelten Punkten veröffentlichen.', landing_threshold();
  end if;
  if coalesce(p_published, false) and p_player is not null then
    if (select guardian_user_id is not null and guardian_user_id <> auth.uid() from players where id = p_player) then
      raise exception 'Deine Seite veröffentlichen deine Eltern – zeig sie ihnen. Du kannst sie schon vorbereiten.';
    end if;
    if (select landing_consent_at is null from players where id = p_player) then
      raise exception 'Bitte zuerst unter „Ich“ der öffentlichen Webseite zustimmen.';
    end if;
  end if;
  if exists (select 1 from landing_pages where slug = slug_ and not ((p_player is not null and player_id = p_player)
             or (p_player is null and user_id = auth.uid() and kind = 'trainer'))) then
    raise exception 'Diese Adresse ist schon vergeben.';
  end if;
  if p_player is not null then
    insert into landing_pages (kind, player_id, slug, headline, bio, highlights, video_url, published)
    values ('spieler', p_player, slug_, coalesce(p_headline, ''), coalesce(p_bio, ''), coalesce(p_highlights, ''), nullif(trim(p_video), ''), coalesce(p_published, false))
    on conflict (player_id) do update set slug = excluded.slug, headline = excluded.headline, bio = excluded.bio, highlights = excluded.highlights,
      video_url = excluded.video_url, published = excluded.published, updated_at = now();
  else
    update landing_pages set slug = slug_, headline = coalesce(p_headline, ''), bio = coalesce(p_bio, ''), highlights = coalesce(p_highlights, ''),
                             video_url = nullif(trim(p_video), ''), published = coalesce(p_published, false), updated_at = now()
     where user_id = auth.uid() and kind = 'trainer';
    if not found then
      insert into landing_pages (kind, user_id, slug, headline, bio, highlights, video_url, published)
      values ('trainer', auth.uid(), slug_, coalesce(p_headline, ''), coalesce(p_bio, ''), coalesce(p_highlights, ''), nullif(trim(p_video), ''), coalesce(p_published, false));
    end if;
  end if;
end $$;

create or replace function landing_public(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  lp landing_pages;
  pl players;
  rb jsonb;
begin
  select * into lp from landing_pages where slug = lower(trim(p_slug)) and published;
  if not found then return jsonb_build_object('found', false); end if;
  if lp.kind = 'spieler' then
    select * into pl from players where id = lp.player_id and anonymized_at is null and landing_consent_at is not null;
    if not found then return jsonb_build_object('found', false); end if;
    rb := rating_breakdown(pl.id);
    return jsonb_build_object('found', true, 'kind', 'spieler',
      'name', case when u_class(pl.birth_year) >= 14 then pl.nickname else left(pl.nickname, 1) || '.' end, 'avatar', pl.avatar, 'position', pl.preferred_position,
      'headline', lp.headline, 'bio', lp.bio, 'highlights', lp.highlights, 'video', lp.video_url, 'go4pro_id', 'G4P-' || pl.code,
      'overall', rb -> 'overall', 'attributes', rb -> 'attributes',
      'club', case when u_class(pl.birth_year) >= 14 then (select c.name || ' · ' || t.name from teams t join clubs c on c.id = t.club_id where t.id = active_team_of(pl.id)) end,
      'ratings', (select jsonb_build_object('count', count(*), 'avg', round(avg(avg_stars), 2)) from ratings where rated_player_id = pl.id and hidden_at is null));
  end if;
  return jsonb_build_object('found', true, 'kind', 'trainer',
    'name', (select display_name from profiles where id = lp.user_id), 'avatar', (select avatar from profiles where id = lp.user_id),
    'headline', lp.headline, 'bio', lp.bio, 'highlights', lp.highlights, 'video', lp.video_url,
    'clubs', (select coalesce(jsonb_agg(distinct c.name), '[]'::jsonb) from club_memberships m join clubs c on c.id = m.club_id
               where m.user_id = lp.user_id and m.status = 'approved' and (m.valid_to is null or m.valid_to >= current_date)),
    'teams', (select coalesce(jsonb_agg(c.name || ' ' || t.name), '[]'::jsonb) from team_staff s join teams t on t.id = s.team_id join clubs c on c.id = t.club_id
               where s.user_id = lp.user_id and s.status = 'approved' and s.to_date is null));
end $$;

create or replace function sponsor_eligibility(p_kind text, p_target uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  ovr int;
  avg_ numeric;
  pl int;
  pr players;
begin
  if p_kind = 'spieler' then
    select * into pr from players where id = p_target;
    if not found or not is_player_owner(p_target) then return jsonb_build_object('ok', false, 'reason', 'Keine Berechtigung.'); end if;
    if pr.own_user_id = auth.uid() and pr.guardian_user_id is not null
       and extract(year from now())::int - pr.birth_year < 17 then
      return jsonb_build_object('ok', false, 'reason', 'Für Spieler*innen unter 16 stellen die Eltern das Gesuch ein.');
    end if;
    if pr.public_consent_at is null then
      return jsonb_build_object('ok', false, 'reason', 'Für die Börse braucht es zuerst die Zustimmung zur Veröffentlichung unter „Ich“.');
    end if;
    ovr := (rating_breakdown(p_target) ->> 'overall')::int;
    return jsonb_build_object('ok', ovr >= 61, 'overall', ovr, 'needed', 61,
                              'reason', case when ovr < 61 then 'Ab Gold-Karte (61) kannst du dich in der Börse präsentieren.' end);
  end if;
  if not (is_team_staff(p_target) or is_platform_admin()) then return jsonb_build_object('ok', false, 'reason', 'Nur Trainer*innen des Teams.'); end if;
  avg_ := team_rating_avg(p_target);
  select l.platz into pl from league_tables l join teams t on t.staffel_id = l.staffel_id where t.id = p_target and l.team_id = p_target;
  return jsonb_build_object('ok', coalesce(avg_, 0) >= 55 or coalesce(pl, 99) <= 3, 'avg', avg_, 'platz', pl,
                            'reason', case when not (coalesce(avg_, 0) >= 55 or coalesce(pl, 99) <= 3)
                                           then 'Ab Ø-Wertung 55 oder Tabellenplatz 1–3 kann das Team ein Gesuch einstellen.' end);
end $$;

create or replace function received_ratings(p_player uuid, p_limit int default 50) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not (is_player_owner(p_player) or is_trainer_of(p_player) or is_platform_admin()) then raise exception 'Keine Berechtigung.'; end if;
  return jsonb_build_object(
    'items', (select coalesce(jsonb_agg(x order by x ->> 'at' desc), '[]'::jsonb) from (
       select jsonb_build_object(
         'id', r.id, 'at', r.created_at, 'role', r.rater_role, 'avg', r.avg_stars, 'reported', r.reported_at is not null,
         'scores', jsonb_strip_nulls(jsonb_build_object('technik', r.technik, 'spielverstaendnis', r.spielverstaendnis, 'athletik', r.athletik,
                                                        'einsatz', r.einsatz, 'fairplay', r.fairplay, 'teamgeist', r.teamgeist)),
         'rater', case when r.rater_player_id is not null then (select case when r.rater_role = 'gegner' and rp.public_consent_at is null
                                                                                  then left(rp.nickname, 1) || '.' else rp.nickname end
                                                                         from players rp where rp.id = r.rater_player_id)
                       else (select display_name from profiles where id = r.rater_user_id) end,
         'rater_avatar', case when r.rater_player_id is not null then (select case when r.rater_role = 'gegner' and rp.public_consent_at is null then null else rp.avatar end
                                                                         from players rp where rp.id = r.rater_player_id)
                              else (select avatar from profiles where id = r.rater_user_id) end,
         'via_parent', r.rater_player_id is not null and exists (select 1 from players rp where rp.id = r.rater_player_id and rp.guardian_user_id = r.rater_user_id),
         'encounter', jsonb_build_object('kind', e.kind, 'title', e.title, 'date', e.occurred_on)) as x
         from ratings r join encounters e on e.id = r.encounter_id
        where r.rated_player_id = p_player and r.hidden_at is null
        order by r.created_at desc limit least(greatest(p_limit, 1), 200)) q),
    'summary', (select jsonb_build_object(
       'count', count(*), 'avg', round(avg(avg_stars), 2),
       'technik', round(avg(technik), 2), 'spielverstaendnis', round(avg(spielverstaendnis), 2), 'athletik', round(avg(athletik), 2),
       'einsatz', round(avg(einsatz), 2), 'fairplay', round(avg(fairplay), 2), 'teamgeist', round(avg(teamgeist), 2),
       'trainer', round(avg(avg_stars) filter (where rater_role = 'trainer'), 2),
       'mitspieler', round(avg(avg_stars) filter (where rater_role = 'mitspieler'), 2),
       'gegner', round(avg(avg_stars) filter (where rater_role = 'gegner'), 2),
       'week', count(*) filter (where created_at > now() - interval '7 days'))
       from ratings where rated_player_id = p_player and hidden_at is null and created_at > now() - interval '180 days'));
end $$;

-- Profilbilder nur als JPEG/PNG
alter table players drop constraint if exists players_avatar_check;
alter table players add constraint players_avatar_check check (avatar is null or (length(avatar) <= 40000 and avatar ~ '^data:image/(jpeg|png);base64,'));
alter table profiles drop constraint if exists profiles_avatar_check;
alter table profiles add constraint profiles_avatar_check check (avatar is null or (length(avatar) <= 40000 and avatar ~ '^data:image/(jpeg|png);base64,'));

-- Eine Stimme pro Person: Eltern mit mehreren Kindern im Team bewerten eine*n Spieler*in pro Begegnung nur einmal
create unique index if not exists ratings_one_per_adult on ratings (encounter_id, rated_player_id, rater_user_id);

-- Wer bewertet? Kinder mit eigenem Login bewerten nur selbst; Trainer*innen nicht das eigene Kind
create or replace function rater_role_for(p_encounter uuid, p_rated uuid, p_rater_player uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare
  e encounters;
  rated_team uuid;
  rater_team uuid;
  rp players;
begin
  select * into e from encounters where id = p_encounter;
  select team_id into rated_team from encounter_participants(p_encounter) where player_id = p_rated;
  if rated_team is null then return null; end if;
  if p_rater_player is null then
    if is_player_owner(p_rated) then return null; end if;
    if is_team_staff(rated_team) then return 'trainer'; end if;
    if e.kind in ('spiel', 'turnier') and e.opponent_team_id is not null
       and is_team_staff(case when rated_team = e.team_id then e.opponent_team_id else e.team_id end) then return 'gegner'; end if;
    return null;
  end if;
  select * into rp from players where id = p_rater_player;
  if not is_player_owner(p_rater_player) or p_rater_player = p_rated then return null; end if;
  if rp.own_user_id is not null and rp.own_user_id <> auth.uid() then return null; end if;
  if exists (select 1 from players b where b.id = p_rated and rp.guardian_user_id is not null and b.guardian_user_id = rp.guardian_user_id) then return null; end if;
  select team_id into rater_team from encounter_participants(p_encounter) where player_id = p_rater_player;
  if rater_team is null then return null; end if;
  if rater_team = rated_team then return 'mitspieler'; end if;
  if e.kind in ('spiel', 'turnier') then return 'gegner'; end if;
  return null;
end $$;
revoke execute on function rater_role_for(uuid, uuid, uuid) from public, anon, authenticated;

-- Trainer*in, die/der zugleich Elternteil ist: eigene Kinder nicht ausblenden
create or replace function hide_rating(p_rating uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from ratings where id = p_rating and ((is_trainer_of(rated_player_id) and not is_player_owner(rated_player_id)) or is_platform_admin())) then
    raise exception 'Ausblenden können Trainer*innen des Teams (nicht beim eigenen Kind).';
  end if;
  update ratings set hidden_at = now(), hidden_by = auth.uid() where id = p_rating and reported_at is not null and hidden_at is null;
  if not found then raise exception 'Ausblenden geht nur bei gemeldeten Bewertungen.'; end if;
end $$;

-- Sponsoring: Kontakt-Freigabe, Statusregeln
create or replace function close_sponsor_listing(p_listing uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update sponsor_listings set status = 'beendet' where id = p_listing and status = 'aktiv' and (created_by = auth.uid() or is_platform_admin());
  if not found then raise exception 'Gesuch nicht gefunden oder schon beendet.'; end if;
  update sponsor_offers set status = 'abgelehnt', answered_at = now() where listing_id = p_listing and status = 'offen';
end $$;

revoke execute on function set_landing_consent(uuid, boolean), my_landing(uuid), save_landing(uuid, text, text, text, text, text, boolean),
  sponsor_eligibility(text, uuid), received_ratings(uuid, int), close_sponsor_listing(uuid) from public, anon;
grant execute on function set_landing_consent(uuid, boolean), my_landing(uuid), save_landing(uuid, text, text, text, text, text, boolean),
  sponsor_eligibility(text, uuid), received_ratings(uuid, int), close_sponsor_listing(uuid) to authenticated;
revoke execute on function landing_public(text) from public;
grant execute on function landing_public(text) to anon, authenticated;
