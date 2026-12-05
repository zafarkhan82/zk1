import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Image, View } from 'react-native';

import { Button, Card, Chip, EmptyState, H, Label, Num, Progress, Row, Screen, T, Wrap, confirmAction } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { notify } from '@/lib/push';
import { pointLevel, timeAgo, usePoints } from '@/lib/ratings';
import { useStore } from '@/lib/store';
import { errorText, supabase } from '@/lib/supabase';

interface Voucher {
  id: string;
  title: string;
  description: string;
  points_cost: number;
  valid_until: string | null;
  partner: string;
  partner_logo: string | null;
  category: string;
  website: string | null;
  left: number | null;
}
interface Redemption {
  code: string;
  check_code: string | null;
  points: number;
  at: string;
  title: string;
  partner: string;
  website: string | null;
  expires_on: string | null;
  used_at: string | null;
  status: 'gültig' | 'benutzt' | 'abgelaufen';
}
interface RedemptionRequest {
  id: string;
  status: 'offen' | 'freigegeben' | 'abgelehnt' | 'zurückgezogen';
  at: string;
  title: string;
  partner: string;
  points: number;
  description: string;
  is_parent: boolean;
}
const dateDe = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('de-DE');

/** Punkte: fürs Bewerten gesammelt, einlösbar gegen Gutscheine der Partner */
export default function Punkte() {
  const { state, players, isStaff, appMode } = useStore();
  const theme = useTheme();
  const hasPlayer = players.length > 0 && !!state.profile;
  const [own, setOwn] = useState(!hasPlayer);
  const pid = own ? null : (state.profile?.id ?? null);
  const [tick, setTick] = useState(0);
  const { info } = usePoints(pid, tick);
  const [shop, setShop] = useState<Voucher[]>([]);
  const [mine, setMine] = useState<Redemption[]>([]);
  const [requests, setRequests] = useState<RedemptionRequest[]>([]);
  const [cat, setCat] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ text: string; ok: boolean; voucher?: string } | null>(null);

  const load = useCallback(async () => {
    const [s, r, q] = await Promise.all([
      supabase.rpc('voucher_shop'),
      supabase.rpc('my_redemptions', { p_player: pid }),
      pid ? supabase.rpc('redemption_requests_for', { p_player: pid }) : Promise.resolve({ data: [] }),
    ]);
    setShop((s.data as Voucher[]) ?? []);
    setMine((r.data as Redemption[]) ?? []);
    setRequests((q.data as RedemptionRequest[]) ?? []);
  }, [pid]);
  useEffect(() => {
    load();
  }, [load, tick]);

  const balance = info?.balance ?? 0;
  const earned = info?.earned ?? 0;
  const { cur, next } = pointLevel(earned);
  const cats = [...new Set(shop.map((v) => v.category))];

  const askParents = !!info?.needs_parent_ok;
  const redeem = (v: Voucher) =>
    confirmAction(
      askParents ? 'Bei deinen Eltern anfragen?' : 'Gutschein einlösen?',
      askParents
        ? `${v.title} von ${v.partner} für ${v.points_cost} Punkte. Deine Eltern bekommen die Anfrage – erst wenn sie zustimmen, werden die Punkte abgezogen.`
        : `${v.title} von ${v.partner} für ${v.points_cost} Punkte${pid ? ` – vom Punktekonto von ${state.profile?.nickname}` : ''}.`,
      async () => {
        setMsg(null);
        const { data, error } = await supabase.rpc('redeem_voucher', { p_voucher: v.id, p_player: pid });
        if (error) return setMsg({ text: errorText(error), ok: false, voucher: v.id });
        const d = data as { pending?: boolean; check_code?: string; request_id?: string };
        if (d.pending && d.request_id) notify('redemption_request', d.request_id);
        setMsg(d.pending ? { text: '✓ Anfrage geschickt! Sobald deine Eltern zustimmen, findest du den Gutschein unten.', ok: true, voucher: v.id } : { text: `✓ Eingelöst! Zeig im Geschäft den Prüfcode ${d.check_code}.`, ok: true, voucher: v.id });
        setTick((t) => t + 1);
      },
      askParents ? 'Anfragen' : 'Einlösen',
    );

  const answer = (q: RedemptionRequest, accept: boolean) =>
    confirmAction(
      accept ? 'Gutschein freigeben?' : 'Anfrage ablehnen?',
      accept ? `${q.title} (${q.partner}) für ${q.points} Punkte vom Konto von ${state.profile?.nickname}.` : `${state.profile?.nickname} bekommt den Gutschein nicht.`,
      async () => {
        setMsg(null);
        const { error } = await supabase.rpc('answer_redemption_request', { p_request: q.id, p_accept: accept });
        if (error) return setMsg({ text: errorText(error), ok: false });
        setMsg({ text: accept ? 'Freigegeben – der Gutschein steht unten bei den Gutscheinen.' : 'Anfrage abgelehnt.', ok: true });
        setTick((t) => t + 1);
      },
      accept ? 'Freigeben' : 'Ablehnen',
    );
  const openReq = requests.filter((q) => q.status === 'offen');

  return (
    <Screen>
      <H size={44}>Punkte</H>
      {!!pid && (players.length > 1 || !state.profile?.isMe) && (
        <T size={14} color="textSecondary">
          Punktekonto von {state.profile?.nickname}
        </T>
      )}
      {hasPlayer && isStaff && (
        <Wrap>
          <Chip label={state.profile!.nickname} selected={!own} onPress={() => setOwn(false)} />
          <Chip label="Mein Trainer-Konto" selected={own} onPress={() => setOwn(true)} />
        </Wrap>
      )}

      <Card style={{ gap: 10, borderColor: theme.gold, borderWidth: 1 }}>
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <View>
            <Label>Guthaben</Label>
            <Num size={60} color="goldText">
              {balance}
            </Num>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Label color="primary">{cur.label}</Label>
            <T size={12} color="textSecondary">
              {earned} gesammelt
            </T>
          </View>
        </Row>
        {next && (
          <>
            <Progress value={(earned - cur.min) / (next.min - cur.min)} color={theme.gold} />
            <T size={12} color="textSecondary">
              Noch {next.min - earned} Punkte bis {next.label}
              {next.unlock ? ` – dann schaltest du frei: ${next.unlock}` : ''}
            </T>
          </>
        )}
        {!!info?.expiring_soon && (
          <T size={13} weight="700" style={{ color: theme.goldText }}>
            ⏳ {info.expiring_soon} Punkte verfallen in den nächsten 30 Tagen – jetzt einlösen!
          </T>
        )}
        <T size={13}>
          Jede Bewertung bringt 10 Punkte – bis zu 10 Bewertungen am Tag, also höchstens 100 Punkte. Punkte verfallen 12 Monate nach dem Sammeln.
          Gutscheine kosten Punkte – gesammelte Punkte für Stufen bleiben.
          {askParents ? ' Gutscheine fragst du bei deinen Eltern an.' : ''}
        </T>
        <Row style={{ gap: 8 }}>
          <Button title="Bewerten" onPress={() => router.push('/bewerten')} style={{ flex: 1 }} />
          {earned >= 300 && <Button title="Meine Seite" variant="secondary" onPress={() => router.push('/seite')} style={{ flex: 1 }} />}
        </Row>
      </Card>

      {msg && !msg.voucher && (
        <Card style={{ borderColor: msg.ok ? theme.success : theme.danger, borderWidth: 1.5 }}>
          <T weight="700" style={{ fontSize: msg.ok ? 18 : 14 }}>
            {msg.text}
          </T>
        </Card>
      )}

      {openReq.length > 0 && (
        <Card style={{ gap: 10, borderColor: theme.primary, borderWidth: 1.5 }}>
          <Label color="primary">{openReq[0].is_parent ? `Anfragen von ${state.profile?.nickname}` : 'Wartet auf deine Eltern'}</Label>
          {openReq.map((q) => (
            <View key={q.id} style={{ gap: 6, padding: 10, borderRadius: 12, backgroundColor: theme.backgroundSelected }}>
              <T weight="700">
                {q.title} · {q.partner}
              </T>
              <T size={12} color="textSecondary">
                {q.points} Punkte · {timeAgo(q.at)}
              </T>
              {q.is_parent ? (
                <Row style={{ gap: 8 }}>
                  <Button title="Freigeben" onPress={() => answer(q, true)} style={{ flex: 1, minHeight: 38 }} />
                  <Button title="Ablehnen" variant="secondary" onPress={() => answer(q, false)} style={{ flex: 1, minHeight: 38 }} />
                </Row>
              ) : (
                <Button
                  title="Anfrage zurückziehen"
                  variant="secondary"
                  style={{ minHeight: 36 }}
                  onPress={async () => {
                    await supabase.rpc('withdraw_redemption_request', { p_request: q.id });
                    setTick((t) => t + 1);
                  }}
                />
              )}
            </View>
          ))}
        </Card>
      )}

      <Label>Gutscheine unserer Partner</Label>
      {cats.length > 1 && (
        <Wrap>
          <Chip label="Alle" selected={!cat} onPress={() => setCat(null)} />
          {cats.map((c) => (
            <Chip key={c} label={c[0].toUpperCase() + c.slice(1)} selected={cat === c} onPress={() => setCat(c)} />
          ))}
        </Wrap>
      )}
      {shop.length === 0 ? (
        <EmptyState emoji="🎁" title="Bald gibt es Gutscheine" text="Sportgeschäfte, Camps und mehr stellen hier Gutscheine bereit. Du kennst einen Partner? Er kann sich unter Partner werden anmelden." />
      ) : (
        shop
          .filter((v) => !cat || v.category === cat)
          .map((v) => {
            const can = balance >= v.points_cost && v.left !== 0;
            return (
              <Card key={v.id} style={{ gap: 10 }}>
                <Row style={{ gap: 12 }}>
                  {v.partner_logo ? (
                    <Image source={{ uri: v.partner_logo }} style={{ width: 48, height: 48, borderRadius: 12 }} />
                  ) : (
                    <View style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: theme.backgroundSelected, alignItems: 'center', justifyContent: 'center' }}>
                      <T size={22}>🎁</T>
                    </View>
                  )}
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T weight="800">{v.title}</T>
                    <T size={12} color="textSecondary">
                      {v.partner}
                      {v.valid_until ? ` · bis ${new Date(v.valid_until).toLocaleDateString('de-DE')}` : ''}
                      {v.left != null ? ` · noch ${v.left}` : ''}
                    </T>
                  </View>
                  <Num size={26} color="goldText">
                    {v.points_cost}
                  </Num>
                </Row>
                {!!v.description && <T size={13}>{v.description}</T>}
                {msg?.voucher === v.id && (
                  <T size={14} weight="700" style={{ color: msg.ok ? theme.success : theme.danger }}>
                    {msg.text}
                  </T>
                )}
                {openReq.some((q) => q.title === v.title) ? (
                  <Button title="⏳ Wartet auf deine Eltern" variant="secondary" disabled onPress={() => {}} />
                ) : (
                <Button
                  title={v.left === 0 ? 'Vergriffen' : can ? (askParents ? `Bei Eltern anfragen · ${v.points_cost} Punkte` : `Für ${v.points_cost} Punkte einlösen`) : `Noch ${v.points_cost - balance} Punkte`}
                  variant={can ? 'primary' : 'secondary'}
                  disabled={!can}
                  onPress={() => redeem(v)}
                />
                )}
              </Card>
            );
          })
      )}

      {mine.length > 0 && (
        <>
          <Label>Deine Gutscheine</Label>
          {mine.map((r, i) => {
            const valid = r.status === 'gültig';
            return (
              <Card key={i} style={{ gap: 6, opacity: valid ? 1 : 0.6, borderColor: valid ? theme.success : 'transparent', borderWidth: valid ? 1 : 0 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T weight="700" style={{ flex: 1 }}>
                    {r.title} · {r.partner}
                  </T>
                  <T size={12} weight="800" color={valid ? 'success' : 'textSecondary'}>
                    {r.status === 'gültig' ? 'GÜLTIG' : r.status === 'benutzt' ? 'BENUTZT' : 'ABGELAUFEN'}
                  </T>
                </Row>
                {!!r.check_code && (
                  <View style={{ alignItems: 'center', paddingVertical: 10, borderRadius: 12, backgroundColor: theme.backgroundSelected }}>
                    <T size={11} color="textSecondary">
                      Prüfcode – im Geschäft zeigen
                    </T>
                    <T size={26} weight="800" color={valid ? 'primary' : 'textSecondary'} style={{ letterSpacing: 2 }}>
                      {r.check_code}
                    </T>
                  </View>
                )}
                <T size={13}>
                  Gutschein-Code: <T size={13} weight="800">{r.code}</T>
                </T>
                <T size={12} color="textSecondary">
                  {r.status === 'benutzt' && r.used_at
                    ? `Im Geschäft benutzt am ${new Date(r.used_at).toLocaleDateString('de-DE')}`
                    : r.expires_on
                      ? `${r.status === 'abgelaufen' ? 'Abgelaufen am' : 'Gültig bis'} ${dateDe(r.expires_on)}`
                      : ''}
                  {` · eingelöst ${timeAgo(r.at)} · ${r.points} Punkte`}
                  {r.website ? ` · ${r.website}` : ''}
                </T>
              </Card>
            );
          })}
        </>
      )}

      {!!info?.history.length && (
        <>
          <Label>Verlauf</Label>
          <Card style={{ gap: 8 }}>
            {info.history.slice(0, 20).map((h, i) => (
              <Row key={i} style={{ justifyContent: 'space-between' }}>
                <T size={13} style={{ flex: 1 }} numberOfLines={1}>
                  {h.reason}
                </T>
                <T size={13} weight="800" color={h.amount > 0 ? 'gold' : 'textSecondary'}>
                  {h.amount > 0 ? '+' : ''}
                  {h.amount}
                </T>
              </Row>
            ))}
          </Card>
        </>
      )}

      <Row style={{ gap: 8 }}>
        {appMode !== 'spieler' && <Button title="Partner werden" variant="secondary" onPress={() => router.push('/partner')} style={{ flex: 1 }} />}
 <Button title="Sponsoring" variant="secondary" onPress={() => router.push('/sponsoring')} style={{ flex: 1 }} />
      </Row>
    </Screen>
  );
}
