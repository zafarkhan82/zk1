import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button, Card, Chip, Field, H, Label, Row, Screen, T, Wrap, confirmAction } from '@/components/ui';
import { Font } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useStore } from '@/lib/store';
import { errorText, supabase } from '@/lib/supabase';
import { EVENT_KIND, mapsLink, respond, timeDe, whenDe, type Answer, type EventKind } from '@/lib/termine';

/* eslint-disable @typescript-eslint/no-explicit-any */
interface Detail {
  event: {
    id: string;
    team_id: string;
    kind: EventKind;
    title: string;
    starts_at: string;
    ends_at: string | null;
    meet_at: string | null;
    location_name: string | null;
    address: string | null;
    notes: string | null;
    cancelled_at: string | null;
    encounter_id: string | null;
  };
  staff: boolean;
  team: string;
  players: { player_id: string; nickname: string; avatar: string | null; jersey: number | null; status: Answer | null; note: string | null; present: boolean | null; mine: boolean }[];
  rides: { id: string; driver: string; mine: boolean; seats: number; from: string | null; departs_at: string | null; direction: string; note: string | null; passengers: { player_id: string; nickname: string; mine: boolean }[] }[];
  plan: { title: string; focus: string | null; items: { title: string; minutes?: number; note?: string }[] } | null;
}

const GROUPS: { id: Answer | 'offen'; label: string }[] = [
  { id: 'zugesagt', label: 'Dabei' },
  { id: 'vielleicht', label: 'Vielleicht' },
  { id: 'abgesagt', label: 'Nicht dabei' },
  { id: 'offen', label: 'Noch keine Antwort' },
];

export default function Termin() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { players } = useStore();
  const theme = useTheme();
  const [d, setD] = useState<Detail | null>(null);
  const [err, setErr] = useState('');
  const [offer, setOffer] = useState(false);
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('event_detail', { p_event: id });
    if (error) return setErr(errorText(error));
    setD(data as Detail);
  }, [id]);
  useEffect(() => {
    load();
  }, [load]);

  if (err) return <Screen><T>{err}</T></Screen>;
  if (!d) return <ActivityIndicator color={theme.primary} style={{ marginTop: 60 }} />;
  const e = d.event;
  const k = EVENT_KIND[e.kind];
  const mine = d.players.filter((p) => p.mine);
  const isPast = new Date(e.starts_at).getTime() < Date.now() + 30 * 60 * 1000;
  const daysAgo = Math.floor((Date.now() - new Date(e.starts_at).getTime()) / 86400000);
  const canRate = d.staff && e.kind !== 'sonstiges' && isPast && daysAgo <= 6 && !e.cancelled_at;
  const run = async (fn: () => Promise<unknown>) => {
    setErr('');
    try {
      await fn();
      await load();
    } catch (x) {
      setErr(errorText(x));
    }
  };
  const rpc = async (name: string, args: Record<string, unknown>) => {
    const { data, error } = await supabase.rpc(name, args);
    if (error) throw error;
    return data;
  };
  const isAdult = !players.some((p) => p.isMe && new Date().getFullYear() - p.birthYear < 18);
  const kidSelf = players.some((p) => p.isMe && p.hasGuardian);
  const myRide = d.rides.find((r) => r.passengers.some((x) => x.mine));

  return (
    <Screen>
      <Label color="primary">
        {k.emoji} {k.label} · {d.team}
      </Label>
      <H size={34}>{e.cancelled_at ? `Abgesagt: ${e.title}` : e.title}</H>
      <Card style={{ gap: 6 }}>
        <T weight="700">{whenDe(e.starts_at)}{e.ends_at ? ` – ${timeDe(e.ends_at)} Uhr` : ''}</T>
        {!!e.meet_at && <T size={14}>Treffpunkt: {timeDe(e.meet_at)} Uhr</T>}
        {!!(e.location_name || e.address) && (
          <Pressable accessibilityRole="link" onPress={() => Linking.openURL(mapsLink(e.address || e.location_name || ''))}>
            <T size={14} color="primary">
              📍 {[e.location_name, e.address].filter(Boolean).join(' · ')} – Karte öffnen
            </T>
          </Pressable>
        )}
        {!!e.notes && <T size={14}>{e.notes}</T>}
      </Card>

      {!!myRide && (
        <Card style={{ gap: 4, borderColor: theme.primary, borderWidth: 1.5 }}>
          <Label color="primary">🚗 Dein Treffpunkt</Label>
          <T weight="800">
            {myRide.from ?? 'Bei der Fahrgemeinschaft'}
            {myRide.departs_at ? ` · ${timeDe(myRide.departs_at)} Uhr` : ''}
          </T>
          <T size={13} color="textSecondary">
            Du fährst mit {myRide.driver}.
          </T>
        </Card>
      )}
      {d.staff && (
        <Row style={{ gap: 8 }}>
          <Button title="Bearbeiten" variant="secondary" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/termin-neu', params: { id: e.id } })} />
          <Button
            title={e.cancelled_at ? 'Wieder ansetzen' : 'Absagen'}
            variant={e.cancelled_at ? 'secondary' : 'danger'}
            style={{ flex: 1 }}
            onPress={() =>
              e.cancelled_at
                ? run(() => rpc('cancel_event', { p_event: e.id, p_cancel: false }))
                : confirmAction('Termin absagen?', 'Alle Familien sehen den Termin als abgesagt.', () => run(() => rpc('cancel_event', { p_event: e.id, p_cancel: true })), 'Absagen')
            }
          />
        </Row>
      )}
      {canRate && (
        <Button
          title="⭐ Bewertung für diese Begegnung öffnen"
          onPress={() =>
            run(async () => {
              const day = new Date(e.starts_at);
              const iso = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
              const { error } = await supabase.rpc('create_encounter', { p_team: e.team_id, p_kind: e.kind, p_title: e.title, p_date: iso, p_opponent_team: null });
              if (error && !/schon eine Begegnung|Spielplan/.test(error.message)) throw error;
              router.push({ pathname: '/bewerten', params: { als: 'trainer' } });
            })
          }
        />
      )}

      {mine.length > 0 && !e.cancelled_at && (
        <Card style={{ gap: 10 }}>
          <Label>Deine Antwort</Label>
          {mine.map((p) => (
            <View key={p.player_id} style={{ gap: 6 }}>
              {mine.length > 1 && <T weight="700">{p.nickname}</T>}
              <Wrap>
                {(['zugesagt', 'vielleicht', 'abgesagt'] as Answer[]).map((a) => (
                  <Chip
                    key={a}
                    label={a === 'zugesagt' ? '👍 Dabei' : a === 'abgesagt' ? '👎 Nicht dabei' : '🤔 Vielleicht'}
                    selected={p.status === a}
                    color={a === 'zugesagt' ? theme.success : a === 'abgesagt' ? theme.danger : theme.gold}
                    onPress={() => run(() => respond(e.id, p.player_id, a))}
                  />
                ))}
              </Wrap>
            </View>
          ))}
        </Card>
      )}

      {(
        <Card style={{ gap: 10 }}>
          <Label>🚗 Fahrgemeinschaften</Label>
          {d.rides.length === 0 && <T size={13} color="textSecondary">Noch keine Fahrt angeboten.</T>}
          {d.rides.map((r) => {
            const free = r.seats - r.passengers.length;
            return (
              <View key={r.id} style={{ gap: 6, padding: 10, borderRadius: 12, backgroundColor: theme.backgroundSelected }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T weight="700">
                    {r.driver}
                    {r.direction !== 'beide' ? ` · nur ${r.direction}` : ''}
                  </T>
                  <T size={13} weight="800" color={free > 0 ? 'success' : 'textSecondary'}>
                    {free > 0 ? `${free} frei` : 'voll'}
                  </T>
                </Row>
                <T size={12} color="textSecondary">
                  {[r.from ? `ab ${r.from}` : null, r.departs_at ? `${timeDe(r.departs_at)} Uhr` : null, r.note].filter(Boolean).join(' · ')}
                </T>
                {r.passengers.length > 0 && <T size={13}>Mit: {r.passengers.map((p) => p.nickname).join(', ')}</T>}
                {kidSelf ? (
                  <T size={12} color="textSecondary">Mitfahren regeln deine Eltern.</T>
                ) : (
                <Wrap>
                  {mine.map((p) => {
                    const inRide = r.passengers.some((x) => x.player_id === p.player_id);
                    if (!inRide && free <= 0) return null;
                    return (
                      <Chip
                        key={p.player_id}
                        label={inRide ? `${p.nickname} aussteigen` : `${p.nickname} fährt mit`}
                        selected={inRide}
                        onPress={() =>
                          inRide
                            ? confirmAction('Aussteigen?', `${p.nickname} fährt dann nicht mehr mit ${r.driver}.`, () => run(() => rpc('join_ride', { p_ride: r.id, p_player: p.player_id, p_join: false })), 'Aussteigen')
                            : run(() => rpc('join_ride', { p_ride: r.id, p_player: p.player_id, p_join: true }))
                        }
                      />
                    );
                  })}
                  {r.mine && <Chip label="Fahrt absagen" onPress={() => run(() => rpc('cancel_ride', { p_ride: r.id }))} />}
                </Wrap>
                )}
              </View>
            );
          })}
          {isAdult && !e.cancelled_at && (offer ? <OfferRide eventId={e.id} startsAt={e.starts_at} onDone={() => (setOffer(false), load())} /> : <Button title="Ich kann fahren" variant="secondary" onPress={() => setOffer(true)} />)}
        </Card>
      )}
      {(d.plan || (d.staff && e.kind === 'training')) && (
        <Card style={{ gap: 8 }}>
          <Label>📋 Trainingsplan</Label>
          {d.plan ? (
            <>
              <T weight="700">{d.plan.title}</T>
              {!!d.plan.focus && <T size={13} color="textSecondary">Schwerpunkt: {d.plan.focus}</T>}
              {d.plan.items.map((it, i) => (
                <Row key={i} style={{ gap: 8 }}>
                  <T size={13} weight="800" color="primary">
                    {i + 1}.
                  </T>
                  <T size={14} style={{ flex: 1 }}>
                    {it.title}
                    {it.note ? ` – ${it.note}` : ''}
                  </T>
                  {!!it.minutes && <T size={12} color="textSecondary">{it.minutes} Min.</T>}
                </Row>
              ))}
              <T size={12} color="textSecondary">
                Gesamt {d.plan.items.reduce((s, x) => s + (x.minutes ?? 0), 0)} Min.
              </T>
            </>
          ) : (
            <T size={13} color="textSecondary">Noch kein Plan.</T>
          )}
          {d.staff && (
            <Button title={d.plan ? 'Plan bearbeiten' : 'Plan erstellen'} variant="secondary" onPress={() => router.push({ pathname: '/trainingsplan', params: { event: e.id, team: e.team_id } })} />
          )}
        </Card>
      )}
      <Card style={{ gap: 10 }}>
        <Label>
          Team · {d.players.filter((p) => p.status === 'zugesagt').length} dabei von {d.players.length}
        </Label>
        {GROUPS.map((g) => {
          const list = d.players.filter((p) => (g.id === 'offen' ? !p.status : p.status === g.id));
          if (!list.length) return null;
          return (
            <View key={g.id} style={{ gap: 6 }}>
              <T size={12} weight="700" color="textSecondary">
                {g.label} ({list.length})
              </T>
              {list.map((p) => (
                <Row key={p.player_id} style={{ gap: 10 }}>
                  <Avatar uri={p.avatar} name={p.nickname} size={30} />
                  <View style={{ flex: 1 }}>
                    <T size={14} weight="600">
                      {p.jersey ? `${p.jersey} · ` : ''}
                      {p.nickname}
                    </T>
                    {!!p.note && <T size={12} color="textSecondary">{p.note}</T>}
                  </View>
                  {d.staff && isPast && (
                    <Row style={{ gap: 4 }}>
                      {[true, false].map((v) => (
                        <Pressable
                          key={String(v)}
                          accessibilityRole="button"
                          accessibilityLabel={`${p.nickname} ${v ? 'anwesend' : 'nicht da'}`}
                          aria-pressed={p.present === v}
                          onPress={() => run(() => rpc('set_attendance', { p_event: e.id, p_player: p.player_id, p_present: v }))}
                          style={{ width: 36, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
                            backgroundColor: p.present === v ? (v ? theme.success : theme.danger) : theme.backgroundSelected }}>
                          <Text style={{ color: '#fff', fontFamily: Font.black }}>{v ? '✓' : '✕'}</Text>
                        </Pressable>
                      ))}
                    </Row>
                  )}
                </Row>
              ))}
            </View>
          );
        })}
        {d.staff && isPast && <T size={11} color="textSecondary">✓/✕ = Anwesenheit eintragen.</T>}
      </Card>

      {!!err && <T style={{ color: theme.danger }}>{err}</T>}
    </Screen>
  );
}

function OfferRide({ eventId, startsAt, onDone }: { eventId: string; startsAt: string; onDone: () => void }) {
  const theme = useTheme();
  const [seats, setSeats] = useState(3);
  const [from, setFrom] = useState('');
  const [time, setTime] = useState(() => {
    const t = new Date(new Date(startsAt).getTime() - 30 * 60 * 1000);
    return `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
  });
  const [dir, setDir] = useState<'beide' | 'hin' | 'zurück'>('beide');
  const [err, setErr] = useState('');
  const save = async () => {
    const s = new Date(startsAt);
    const [h, m] = time.split(':').map(Number);
    const dep = Number.isFinite(h) && Number.isFinite(m) ? new Date(s.getFullYear(), s.getMonth(), s.getDate(), h, m).toISOString() : null;
    const { error } = await supabase.rpc('offer_ride', { p_event: eventId, p_seats: seats, p_from: from, p_departs: dep, p_direction: dir, p_note: '' });
    if (error) return setErr(errorText(error));
    onDone();
  };
  return (
    <View style={{ gap: 8, padding: 12, borderRadius: 12, backgroundColor: theme.background }}>
      <Label>Freie Plätze</Label>
      <Wrap>
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <Chip key={n} label={String(n)} selected={seats === n} onPress={() => setSeats(n)} />
        ))}
      </Wrap>
      <Wrap>
        {(['beide', 'hin', 'zurück'] as const).map((x) => (
          <Chip key={x} label={x === 'beide' ? 'Hin & zurück' : x === 'hin' ? 'Nur hin' : 'Nur zurück'} selected={dir === x} onPress={() => setDir(x)} />
        ))}
      </Wrap>
      <Field label="Abfahrt von (Treffpunkt, keine Privatadresse nötig)" value={from} onChangeText={setFrom} placeholder="Parkplatz Rewe" maxLength={120} />
      <Field label="Abfahrt um" value={time} onChangeText={setTime} maxLength={5} />
      {!!err && <T size={12} style={{ color: theme.danger }}>{err}</T>}
      <Button title="Fahrt anbieten" onPress={save} />
    </View>
  );
}
