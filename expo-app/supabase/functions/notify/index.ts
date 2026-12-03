// Supabase Edge Function: Push-Mitteilung nach einer Aktion.
//
// Aufruf aus der App (angemeldet), direkt nach der Aktion:
//   supabase.functions.invoke('notify', { body: { type: 'rating', id } })              – nach submit_rating
//   supabase.functions.invoke('notify', { body: { type: 'redemption_request', id } })  – nach Gutschein-Anfrage eines Kindes
// Geprüft wird: Die aufrufende Person hat die Aktion selbst ausgelöst, sie ist frisch (< 10 Min.) und wurde noch nicht gemeldet.
// Empfänger: Eltern bzw. eigenes Konto der bewerteten Spielerin/des bewerteten Spielers – bzw. die Eltern bei Gutschein-Anfragen.
// Secrets: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (+ von Supabase: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY)
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const ALLOWED_ORIGINS = ['https://zafarkhan82.github.io', 'http://localhost:8081', 'http://localhost:8766'];
const ROLE: Record<string, string> = { trainer: 'Trainer*in', mitspieler: 'Mitspieler*in', gegner: 'Gegner*in' };
const TIER: Record<string, string> = { weiss: 'Weiß', bronze: 'Bronze', silber: 'Silber', gold: 'Gold', platin: 'Schwarz-Platin', diamant: 'Diamant-Blau' };

Deno.serve(async (req) => {
  const origin = req.headers.get('Origin') ?? '';
  const cors = {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  try {
    const body = await req.json();
    const { type, id } = body;
    const url = Deno.env.get('SUPABASE_URL')!;
    const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
    const { data: u } = await userClient.auth.getUser();
    if (!u.user) return json({ error: 'Nicht angemeldet' }, 401);
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
    const fresh = (at: string) => Date.now() - new Date(at).getTime() < 10 * 60 * 1000;

    let recipients: string[] = [];
    let payload: Record<string, string> = {};
    let extra: Record<string, string> | null = null;

    if (type === 'rating') {
      const { data: r } = await admin.from('ratings').select('id, rater_user_id, rated_player_id, rater_role, avg_stars, created_at, notified_at').eq('id', id).maybeSingle();
      if (!r || r.rater_user_id !== u.user.id || r.notified_at || !fresh(r.created_at)) return json({ sent: 0 });
      const { data: p } = await admin.from('players').select('nickname, guardian_user_id, own_user_id').eq('id', r.rated_player_id).maybeSingle();
      if (!p) return json({ sent: 0 });
      recipients = [p.guardian_user_id, p.own_user_id].filter((x): x is string => !!x && x !== u.user.id);
      const stars = String(Number(r.avg_stars).toFixed(1)).replace('.', ',');
      // Niedrige Werte nie in der Mitteilung (Schutz vor Kränkung/Screenshots)
      payload = {
        title: '⭐ Neue Bewertung',
        body: Number(r.avg_stars) >= 3 ? `${p.nickname}: ${stars} von 6 Sternen von ${ROLE[r.rater_role] ?? 'jemandem'}` : `${p.nickname} hat eine neue Bewertung – schau rein.`,
        url: '/zk1/bewertungen',
        tag: 'rating-' + r.rated_player_id,
      };
      await admin.from('ratings').update({ notified_at: new Date().toISOString() }).eq('id', id);
      // Aufgestiegen? (z. B. Silber → Gold) – zusätzliche Mitteilung
      const { data: tier } = await admin.rpc('check_tier_up', { p_player: r.rated_player_id });
      if (tier?.up) extra = { title: '🎉 Du bist aufgestiegen!', body: `${p.nickname} ist jetzt ${TIER[tier.tier] ?? tier.tier}!`, url: '/zk1/karte', tag: 'tier-' + r.rated_player_id };
    } else if (type === 'redemption_request') {
      const { data: q } = await admin.from('redemption_requests').select('id, requested_by, player_id, voucher_id, created_at, notified_at').eq('id', id).maybeSingle();
      if (!q || q.requested_by !== u.user.id || q.notified_at || !fresh(q.created_at)) return json({ sent: 0 });
      const { data: p } = await admin.from('players').select('nickname, guardian_user_id').eq('id', q.player_id).maybeSingle();
      const { data: v } = await admin.from('vouchers').select('title').eq('id', q.voucher_id).maybeSingle();
      if (!p?.guardian_user_id) return json({ sent: 0 });
      recipients = [p.guardian_user_id];
      payload = { title: '🎁 Gutschein-Anfrage', body: `${p.nickname} möchte „${v?.title ?? 'einen Gutschein'}“ einlösen.`, url: '/zk1/punkte', tag: 'req-' + q.id };
      await admin.from('redemption_requests').update({ notified_at: new Date().toISOString() }).eq('id', id);
    } else if (type === 'nudge') {
      // Anstupsen: nur direkt nach nudge_team (Datenbank begrenzt auf 1× pro Begegnung und Person)
      const { data: n } = await admin.from('nudges').select('created_at').eq('encounter_id', id).eq('user_id', u.user.id).maybeSingle();
      if (!n || !fresh(n.created_at) || Date.now() - new Date(n.created_at).getTime() > 2 * 60 * 1000) return json({ sent: 0 });
      const team = String(body.team ?? '');
      const { data: parts } = await admin.rpc('encounter_participants', { p_encounter: id });
      const { data: rated } = await admin.from('ratings').select('rater_player_id').eq('encounter_id', id);
      const done = new Set((rated ?? []).map((x: { rater_player_id: string | null }) => x.rater_player_id));
      const missing = (parts ?? []).filter((x: { team_id: string; player_id: string }) => x.team_id === team && !done.has(x.player_id)).map((x: { player_id: string }) => x.player_id);
      if (!missing.length) return json({ sent: 0 });
      const { data: pl } = await admin.from('players').select('guardian_user_id, own_user_id').in('id', missing);
      recipients = [...new Set((pl ?? []).flatMap((x: { guardian_user_id: string | null; own_user_id: string | null }) => [x.own_user_id ?? x.guardian_user_id]).filter((x): x is string => !!x && x !== u.user.id))];
      payload = { title: '📣 Dein Team wartet auf dich', body: 'Bewerte noch die letzte Begegnung – wenn alle mitmachen, gibt es +20 Bonuspunkte für jede*n!', url: '/zk1/bewerten', tag: 'nudge-' + id };
    } else {
      return json({ error: 'Unbekannter Typ' }, 400);
    }

    if (!recipients.length) return json({ sent: 0 });
    const { data: subs } = await admin.from('push_subscriptions').select('id, endpoint, p256dh, auth').in('user_id', recipients);
    webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT')!, Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!);
    let sent = 0;
    const failed: (number | string)[] = [];
    for (const s of subs ?? []) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 3600 });
        if (extra) await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(extra), { TTL: 86400 });
        sent++;
        await admin.from('push_subscriptions').update({ last_ok_at: new Date().toISOString() }).eq('id', s.id);
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        failed.push(code ?? String((e as Error).message ?? e).slice(0, 80));
        if (code === 404 || code === 410) await admin.from('push_subscriptions').delete().eq('id', s.id); // Gerät abgemeldet
      }
    }
    return json({ sent, failed });
  } catch (e) {
    return json({ error: String((e as Error).message ?? e) }, 500);
  }
});
