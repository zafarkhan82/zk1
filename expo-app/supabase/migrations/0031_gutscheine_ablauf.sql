-- Go4Pro 0031: Gutscheine – Gültigkeit und Entwerten beim Partner, Eltern-Freigabe für Kinder unter 16, Verfall von Punkten nach 12 Monaten.

-- ───────────── 1. Eingelöste Gutscheine: eigener Prüfcode, Gültigkeit, Entwerten ─────────────
alter table redemptions add column if not exists check_code text;
alter table redemptions add column if not exists expires_on date;
alter table redemptions add column if not exists used_at timestamptz;
create unique index if not exists redemptions_check_code on redemptions (check_code) where check_code is not null;

-- Prüfcode: kurz, eindeutig, ohne verwechselbare Zeichen (0/O, 1/I)
create or replace function new_check_code() returns text
language plpgsql volatile set search_path = public as $$
declare
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  c text;
begin
  loop
    c := 'G4P-' || (select string_agg(substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1), '') from generate_series(1, 6));
    exit when not exists (select 1 from redemptions where check_code = c);
  end loop;
  return c;
end $$;
revoke execute on function new_check_code() from public, anon, authenticated;

-- Vorhandene Einlösungen nachrüsten
update redemptions r set check_code = new_check_code(),
       expires_on = coalesce((select v.valid_until from vouchers v where v.id = r.voucher_id), (r.created_at at time zone 'Europe/Berlin')::date + 365)
 where check_code is null;

-- ───────────── 2. Eltern-Freigabe: Kinder unter 16 mit eigenem Zugang fragen an ─────────────
create table if not exists redemption_requests (
  id uuid primary key default gen_random_uuid(),
  voucher_id uuid not null references vouchers (id),
  player_id uuid not null references players (id),
  requested_by uuid not null references profiles (id),
  status text not null default 'offen' check (status in ('offen', 'freigegeben', 'abgelehnt', 'zurückgezogen')),
  redemption_id uuid references redemptions (id),
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  answered_by uuid references profiles (id)
);
alter table redemption_requests enable row level security;
create unique index if not exists redemption_request_open on redemption_requests (voucher_id, player_id) where status = 'offen';

create or replace function needs_parent_ok(p_player uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from players p where p.id = p_player and p.guardian_user_id is not null and p.own_user_id = auth.uid()
                   and extract(year from (now() at time zone 'Europe/Berlin'))::int - p.birth_year < 17);
$$;
revoke execute on function needs_parent_ok(uuid) from public, anon, authenticated;

-- ───────────── 3. Punkte verfallen 12 Monate nach dem Sammeln (älteste zuerst) ─────────────
-- Verfällt: Punkte älter als 12 Monate, soweit sie nicht schon ausgegeben oder verfallen sind.
create or replace function points_expiring(p_player uuid, p_user uuid, p_before timestamptz) returns int
language sql stable security definer set search_path = public as $$
  select greatest(0,
    coalesce(sum(amount) filter (where amount > 0 and created_at < p_before - interval '12 months'), 0)
    + coalesce(sum(amount) filter (where amount < 0), 0))::int
    from points_ledger
   where (p_player is not null and player_id = p_player) or (p_player is null and user_id = p_user);
$$;
revoke execute on function points_expiring(uuid, uuid, timestamptz) from public, anon, authenticated;

create or replace function expire_points() returns int
language plpgsql security definer set search_path = public as $$
declare
  acc record;
  amt int;
  n int := 0;
begin
  for acc in select distinct player_id, case when player_id is null then user_id end as user_id from points_ledger loop
    perform pg_advisory_xact_lock(hashtext('points:' || coalesce(acc.player_id, acc.user_id)::text));
    amt := points_expiring(acc.player_id, acc.user_id, now());
    if amt > 0 then
      insert into points_ledger (player_id, user_id, amount, reason) values (acc.player_id, acc.user_id, -amt, 'Punkte verfallen (älter als 12 Monate)');
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;
revoke execute on function expire_points() from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname = 'go4pro-expire-points';
select cron.schedule('go4pro-expire-points', '17 2 * * *', 'select public.expire_points()');

-- Punkte-Übersicht: mit „verfällt bald“ (in den nächsten 30 Tagen)
create or replace function my_points(p_player uuid default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  bal int;
begin
  if p_player is not null and not (is_player_owner(p_player) or is_platform_admin()) then raise exception 'Keine Berechtigung.'; end if;
  if p_player is null and auth.uid() is null then raise exception 'Bitte anmelden.'; end if;
  bal := points_balance(p_player, auth.uid());
  return jsonb_build_object(
    'balance', bal,
    'earned', (select coalesce(sum(amount) filter (where amount > 0), 0) from points_ledger
                where (p_player is not null and player_id = p_player) or (p_player is null and user_id = auth.uid())),
    'expiring_soon', least(bal, points_expiring(p_player, auth.uid(), now() + interval '30 days')),
    'needs_parent_ok', p_player is not null and needs_parent_ok(p_player),
    'history', (select coalesce(jsonb_agg(jsonb_build_object('amount', amount, 'reason', reason, 'at', created_at) order by created_at desc), '[]'::jsonb)
                  from (select * from points_ledger
                         where (p_player is not null and player_id = p_player) or (p_player is null and user_id = auth.uid())
                         order by created_at desc limit 30) x));
end $$;

-- Einlösen. Kinder unter 16 mit eigenem Zugang stellen eine Anfrage an die Eltern (Punkte werden erst bei Freigabe abgezogen).
create or replace function redeem_voucher(p_voucher uuid, p_player uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v vouchers;
  bal int;
  code_ text;
  cid uuid;
  rid uuid := gen_random_uuid();
  chk text;
  rq uuid;
begin
  if auth.uid() is null then raise exception 'Bitte anmelden.'; end if;
  if p_player is not null and not is_player_owner(p_player) then raise exception 'Keine Berechtigung.'; end if;
  perform pg_advisory_xact_lock(hashtext('points:' || coalesce(p_player, auth.uid())::text));
  select * into v from vouchers where id = p_voucher and active and (valid_until is null or valid_until >= go_today()) for update;
  if not found or not exists (select 1 from partners where id = v.partner_id and status = 'approved') then
    raise exception 'Dieser Gutschein ist nicht mehr verfügbar.';
  end if;
  bal := points_balance(p_player, auth.uid());
  if bal < v.points_cost then raise exception 'Dafür fehlen dir noch % Punkte.', v.points_cost - bal; end if;

  if p_player is not null and needs_parent_ok(p_player) then
    begin
      insert into redemption_requests (voucher_id, player_id, requested_by) values (v.id, p_player, auth.uid()) returning id into rq;
    exception when unique_violation then
      raise exception 'Du hast diesen Gutschein schon bei deinen Eltern angefragt.';
    end;
    return jsonb_build_object('pending', true, 'request_id', rq, 'points', v.points_cost);
  end if;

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
  chk := new_check_code();
  insert into redemptions (id, voucher_id, player_id, user_id, points, code, check_code, expires_on)
  values (rid, v.id, p_player, auth.uid(), v.points_cost, code_, chk, coalesce(v.valid_until, go_today() + 365));
  insert into points_ledger (player_id, user_id, amount, reason, ref_id)
  values (p_player, case when p_player is null then auth.uid() end, -v.points_cost, 'Gutschein: ' || v.title, rid);
  if points_balance(p_player, auth.uid()) < 0 then raise exception 'Nicht genug Punkte.'; end if;
  return jsonb_build_object('code', code_, 'check_code', chk, 'expires_on', coalesce(v.valid_until, go_today() + 365), 'points', v.points_cost);
end $$;

-- Anfragen der eigenen Kinder (für Eltern) bzw. eigene Anfragen (für das Kind)
create or replace function redemption_requests_for(p_player uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when is_player_owner(p_player) then coalesce(jsonb_agg(jsonb_build_object(
           'id', q.id, 'status', q.status, 'at', q.created_at, 'title', v.title, 'partner', p.name, 'points', v.points_cost,
           'description', v.description, 'is_parent', (select guardian_user_id = auth.uid() from players where id = q.player_id))
           order by q.status = 'offen' desc, q.created_at desc), '[]'::jsonb) end
    from redemption_requests q join vouchers v on v.id = q.voucher_id join partners p on p.id = v.partner_id
   where q.player_id = p_player and q.created_at > now() - interval '60 days';
$$;

create or replace function answer_redemption_request(p_request uuid, p_accept boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  q redemption_requests;
  res jsonb;
begin
  select * into q from redemption_requests where id = p_request for update;
  if not found or q.status <> 'offen' then raise exception 'Diese Anfrage ist schon erledigt.'; end if;
  if not exists (select 1 from players where id = q.player_id and guardian_user_id = auth.uid()) then
    raise exception 'Gutschein-Anfragen geben die Eltern frei.';
  end if;
  if p_accept then
    res := redeem_voucher(q.voucher_id, q.player_id);
    update redemption_requests set status = 'freigegeben', answered_at = now(), answered_by = auth.uid(),
           redemption_id = (select id from redemptions where check_code = res ->> 'check_code') where id = q.id;
    return res;
  end if;
  update redemption_requests set status = 'abgelehnt', answered_at = now(), answered_by = auth.uid() where id = q.id;
  return jsonb_build_object('rejected', true);
end $$;

create or replace function withdraw_redemption_request(p_request uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update redemption_requests set status = 'zurückgezogen', answered_at = now() where id = p_request and status = 'offen' and requested_by = auth.uid();
  if not found then raise exception 'Anfrage nicht gefunden.'; end if;
end $$;

-- Eingelöste Gutscheine mit Prüfcode, Gültigkeit und Status
create or replace function my_redemptions(p_player uuid default null) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('code', r.code, 'check_code', r.check_code, 'points', r.points, 'at', r.created_at,
                                               'title', v.title, 'partner', p.name, 'website', p.website, 'expires_on', r.expires_on,
                                               'used_at', r.used_at,
                                               'status', case when r.used_at is not null then 'benutzt'
                                                              when r.expires_on < go_today() then 'abgelaufen' else 'gültig' end)
                            order by (r.used_at is null and r.expires_on >= go_today()) desc, r.created_at desc), '[]'::jsonb)
    from redemptions r join vouchers v on v.id = r.voucher_id join partners p on p.id = v.partner_id
   where (p_player is not null and r.player_id = p_player and is_player_owner(p_player))
      or (p_player is null and r.player_id is null and r.user_id = auth.uid());
$$;

-- Partner: Prüfcode prüfen und entwerten (nur eigene Gutscheine; keine Personendaten)
create or replace function check_redemption(p_code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  r record;
begin
  select rd.*, v.title, v.partner_id, p.name as partner into r
    from redemptions rd join vouchers v on v.id = rd.voucher_id join partners p on p.id = v.partner_id
   where rd.check_code = upper(trim(p_code)) and p.owner_user_id = auth.uid() and p.status = 'approved';
  if not found then return jsonb_build_object('found', false); end if;
  return jsonb_build_object('found', true, 'title', r.title, 'partner', r.partner, 'code', r.code, 'at', r.created_at, 'expires_on', r.expires_on,
                            'used_at', r.used_at,
                            'status', case when r.used_at is not null then 'benutzt' when r.expires_on < go_today() then 'abgelaufen' else 'gültig' end);
end $$;

create or replace function use_redemption(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  rid uuid;
  st jsonb;
begin
  st := check_redemption(p_code);
  if not (st ->> 'found')::boolean then raise exception 'Code nicht gefunden – nur Gutscheine deines Geschäfts lassen sich prüfen.'; end if;
  if st ->> 'status' = 'benutzt' then raise exception 'Dieser Gutschein wurde schon am % benutzt.', to_char((st ->> 'used_at')::timestamptz at time zone 'Europe/Berlin', 'DD.MM.YYYY HH24:MI'); end if;
  if st ->> 'status' = 'abgelaufen' then raise exception 'Dieser Gutschein ist seit % abgelaufen.', to_char((st ->> 'expires_on')::date, 'DD.MM.YYYY'); end if;
  update redemptions set used_at = now() where check_code = upper(trim(p_code)) and used_at is null returning id into rid;
  if rid is null then raise exception 'Dieser Gutschein wurde gerade schon benutzt.'; end if;
  return check_redemption(p_code);
end $$;

-- Partner-Übersicht: eingelöst / benutzt je Gutschein
create or replace function my_partners() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id, 'name', p.name, 'category', p.category, 'description', p.description, 'website', p.website, 'logo', p.logo,
    'email', p.contact_email, 'status', p.status, 'note', p.review_note,
    'vouchers', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', v.id, 'title', v.title, 'description', v.description, 'points_cost', v.points_cost, 'shared_code', v.shared_code,
        'uses_pool', v.uses_pool, 'stock', v.stock, 'valid_until', v.valid_until, 'active', v.active,
        'redeemed', (select count(*) from redemptions r where r.voucher_id = v.id),
        'used', (select count(*) from redemptions r where r.voucher_id = v.id and r.used_at is not null),
        'codes_left', (select count(*) from voucher_codes c where c.voucher_id = v.id and c.redemption_id is null)) order by v.created_at desc), '[]'::jsonb)
        from vouchers v where v.id is not null and v.partner_id = p.id)) order by p.created_at), '[]'::jsonb)
    from partners p where p.owner_user_id = auth.uid();
$$;

revoke execute on function redeem_voucher(uuid, uuid), my_points(uuid), my_redemptions(uuid), redemption_requests_for(uuid),
  answer_redemption_request(uuid, boolean), withdraw_redemption_request(uuid), check_redemption(text), use_redemption(text), my_partners() from public, anon;
grant execute on function redeem_voucher(uuid, uuid), my_points(uuid), my_redemptions(uuid), redemption_requests_for(uuid),
  answer_redemption_request(uuid, boolean), withdraw_redemption_request(uuid), check_redemption(text), use_redemption(text), my_partners() to authenticated;
revoke truncate, trigger, references on redemption_requests from anon, authenticated;
