import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { NavyHeader, NavyPill } from '@/components/clean';
import { EventCard } from '@/components/event-card';
import { Font } from '@/constants/theme';
import { Button, Card, Chip, EmptyState, Label, Row, Screen, T, Wrap } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { useStore } from '@/lib/store';
import { errorText, supabase } from '@/lib/supabase';
import { euro, useEvents } from '@/lib/termine';

interface Fee {
  id: string;
  title: string;
  cents: number;
  due_on: string | null;
  paid: boolean;
  parent_says_paid: boolean;
  team: string;
}

/** Termine: Familien sagen zu/ab, Trainer*innen sehen alle Teams und legen Termine an */
export default function Termine() {
  const { players, state, isStaff, selectPlayer, staff } = useStore();
  const theme = useTheme();
  const hasPlayer = players.length > 0 && !!state.profile;
  const [asTrainer, setAsTrainer] = useState(!hasPlayer && isStaff);
  const pid = asTrainer ? null : (state.profile?.id ?? null);
  const ev = useEvents(pid, asTrainer || hasPlayer);
  const [fees, setFees] = useState<Fee[]>([]);
  const [msg, setMsg] = useState('');
  const teams = useMemo(
    () => Array.from(new Map(staff.filter((s) => s.teamId && s.membershipStatus === 'approved').map((s) => [s.teamId!, s])).values()),
    [staff],
  );

  useEffect(() => {
    if (!pid) return setFees([]);
    supabase.rpc('my_fees', { p_player: pid }).then(({ data }) => setFees(((data as Fee[]) ?? []).filter((f) => !f.paid)));
  }, [pid]);

  const upcoming = ev.items.filter((e) => new Date(e.starts_at).getTime() > Date.now() - 3 * 3600 * 1000);

  return (
    <Screen
      header={
        <NavyHeader>
          <View style={{ height: 16 }} />
          <Text style={{ fontFamily: Font.display, fontSize: 44, lineHeight: 46, color: '#FFFFFF', textTransform: 'uppercase' }}>Termine</Text>
          <Wrap>
            <NavyPill text={upcoming.length === 1 ? '1 anstehend' : `${upcoming.length} anstehend`} />
          </Wrap>
        </NavyHeader>
      }>
      {hasPlayer && isStaff && (
        <Wrap>
          <Chip label={state.profile!.nickname} selected={!asTrainer} onPress={() => setAsTrainer(false)} />
          <Chip label="Als Trainer*in" selected={asTrainer} onPress={() => setAsTrainer(true)} />
        </Wrap>
      )}
      {!asTrainer && players.length > 1 && (
        <Wrap>
          {players.map((p) => (
            <Chip key={p.id} label={p.nickname} selected={p.id === state.profile?.id} onPress={() => selectPlayer(p.id)} />
          ))}
        </Wrap>
      )}
      {asTrainer && (
        <Row style={{ gap: 8 }}>
          <Button title="+ Termin" onPress={() => router.push('/termin-neu')} style={{ flex: 1 }} />
          <Button
            title="Spiele übernehmen"
            variant="secondary"
            style={{ flex: 1 }}
            onPress={async () => {
              setMsg('');
              let n = 0;
              for (const t of teams) {
                const { data, error } = await supabase.rpc('sync_match_events', { p_team: t.teamId });
                if (error) return setMsg(errorText(error));
                n += (data as number) ?? 0;
              }
              setMsg(n ? `${n} Spiele aus dem Spielplan übernommen.` : 'Keine neuen Spiele im Spielplan.');
              ev.reload();
            }}
          />
        </Row>
      )}
      {!!msg && <T size={13}>{msg}</T>}

      {fees.length > 0 && !(state.profile?.isMe && state.profile.hasGuardian) && (
        <Card style={{ gap: 8, borderColor: theme.gold, borderWidth: 1 }}>
          <Label color="goldText">Offene Beiträge</Label>
          {fees.map((f) => (
            <Row key={f.id} style={{ gap: 8 }}>
              <View style={{ flex: 1 }}>
                <T weight="700">
                  {f.title} · {euro(f.cents)}
                </T>
                <T size={12} color="textSecondary">
                  {f.team}
                  {f.due_on ? ` · fällig ${new Date(f.due_on + 'T12:00:00').toLocaleDateString('de-DE')}` : ''}
                </T>
              </View>
              {state.profile?.isMe && state.profile.hasGuardian ? (
                <T size={12} color="textSecondary">
                  {f.parent_says_paid ? 'Eltern: überwiesen ✓' : 'Eltern kümmern sich'}
                </T>
              ) : f.parent_says_paid ? (
                <T size={12} color="textSecondary">
                  gemeldet ✓
                </T>
              ) : (
                <Button
                  title="Überwiesen"
                  variant="secondary"
                  style={{ minHeight: 34, paddingHorizontal: 12 }}
                  onPress={async () => {
                    await supabase.rpc('mark_fee_paid', { p_due: f.id, p_paid: true });
                    setFees((x) => x.map((y) => (y.id === f.id ? { ...y, parent_says_paid: true } : y)));
                  }}
                />
              )}
            </Row>
          ))}
          <T size={11} color="textSecondary">
            Die Trainerin/der Trainer bestätigt den Eingang in der Teamkasse.
          </T>
        </Card>
      )}

      {ev.loading ? (
        <ActivityIndicator color={theme.primary} style={{ marginTop: 30 }} />
      ) : upcoming.length === 0 ? (
        <EmptyState
          emoji="🗓"
          title="Keine Termine"
          text={asTrainer ? 'Leg Trainings und Spiele an – Eltern sagen dann mit einem Tipp zu oder ab.' : 'Sobald die Trainerin/der Trainer Termine anlegt, sagst du hier mit einem Tipp zu oder ab.'}
        />
      ) : (
        upcoming.map((e) => <EventCard key={e.id} e={e} playerId={pid} showTeam={asTrainer && teams.length > 1} onChange={ev.reload} />)
      )}
    </Screen>
  );
}
