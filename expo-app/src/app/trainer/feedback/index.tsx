import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Linking, ScrollView, Share, Text, TextInput, View } from 'react-native';

import { Button, Card, Checkbox, Chip, H, Label, Row, Screen, T } from '@/components/ui';
import { Font } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useRpc, type FbOverviewRow, type FbRequestRow } from '@/lib/feedback';
import { FEEDBACK_CONSENT_TEXT } from '@/lib/feedback-consent';
import { deadlineText } from '@/lib/feedback-logic';
import { useStore } from '@/lib/store';
import { errorText, supabase } from '@/lib/supabase';

interface Ev {
  id: string;
  team_id: string;
  kind: string;
  title: string;
  starts_at: string;
  cancelled: boolean;
}

const when = (iso: string) => new Date(iso).toLocaleString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/** Trainer*innen: Feedback-Anfragen je Team – anlegen, Rücklauf sehen, Saison-Überblick */
export default function TrainerFeedback() {
  const theme = useTheme();
  const params = useLocalSearchParams<{ team?: string }>();
  const { staff } = useStore();
  const teams = useMemo(() => {
    const seen = new Map<string, string>();
    for (const r of staff) if (r.teamId && r.membershipStatus === 'approved' && r.clubStatus === 'approved') seen.set(r.teamId, `${r.clubName} ${r.teamName ?? ''}`.trim());
    return [...seen].map(([id, name]) => ({ id, name }));
  }, [staff]);
  const [team, setTeam] = useState<string | null>(params.team ?? null);
  useEffect(() => {
    if (!team && teams.length) setTeam(teams[0].id);
  }, [team, teams]);

  const list = useRpc<FbRequestRow[]>('feedback_requests_for', team ? { p_team: team } : null);
  const overview = useRpc<FbOverviewRow[]>('feedback_team_overview', team ? { p_team: team } : null);
  const [events, setEvents] = useState<Ev[]>([]);
  useEffect(() => {
    supabase.rpc('my_events', { p_player: null, p_days_back: 10, p_days_ahead: 3 }).then(({ data }) => setEvents((data as Ev[]) ?? []));
  }, []);
  const games = events.filter((e) => e.team_id === team && !e.cancelled && (e.kind === 'spiel' || e.kind === 'turnier'));

  const [title, setTitle] = useState('');
  const [hours, setHours] = useState(48);
  const [praise, setPraise] = useState(false);
  const [msg, setMsg] = useState('');
  const create = async (ev?: Ev) => {
    if (!team) return;
    setMsg('');
    const { data, error } = await supabase.rpc('create_feedback_request', {
      p_team: team,
      p_title: ev ? ev.title : title.trim() || 'Spiel',
      p_kickoff: ev ? ev.starts_at : new Date().toISOString(),
      p_deadline_hours: hours,
      p_show_praise: praise,
      p_event: ev?.id ?? null,
    });
    if (error) return setMsg(errorText(error));
    router.push({ pathname: '/trainer/feedback/[id]', params: { id: String(data) } });
  };

  const never = (overview.data ?? []).filter((p) => p.games > 0 && p.praised === 0);

  return (
    <Screen>
      <H size={32}>Feedback nach dem Spiel</H>
      <T color="textSecondary">Kurze Rückmeldung der Spieler*innen nach jedem Spiel: Gefühl, Lob für Mitspieler*innen, eigene Stärken und Wünsche. Nur für das Trainerteam sichtbar.</T>
      {teams.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {teams.map((t) => (
            <Chip key={t.id} label={t.name} selected={t.id === team} onPress={() => setTeam(t.id)} />
          ))}
        </ScrollView>
      )}
      {!teams.length && <T color="textSecondary">Du bist noch keinem Team als Trainer*in zugeordnet.</T>}

      {!!team && (
        <Card style={{ gap: 12 }}>
          <Label color="text">Neue Anfrage</Label>
          {games.length ? (
            games.map((g) => {
              const exists = (list.data ?? []).some((r) => r.title === g.title && Math.abs(new Date(r.kickoff).getTime() - new Date(g.starts_at).getTime()) < 60000);
              return (
                <Row key={g.id} style={{ justifyContent: 'space-between' }}>
                  <View style={{ flex: 1 }}>
                    <T weight="700">{g.title}</T>
                    <T size={12} color="textSecondary">
                      {when(g.starts_at)}
                    </T>
                  </View>
                  {exists ? <T size={12} color="textSecondary">angelegt</T> : <Button title="Anfragen" onPress={() => create(g)} />}
                </Row>
              );
            })
          ) : (
            <T size={14} color="textSecondary">Kein Spiel in den letzten 10 Tagen im Kalender. Du kannst trotzdem eine Anfrage anlegen:</T>
          )}
          <View style={{ gap: 6 }}>
            <Label>Ohne Termin: Titel</Label>
            <Row style={{ gap: 8 }}>
              <View style={{ flex: 1 }}>
                <FieldLite value={title} onChange={setTitle} placeholder="z. B. Spiel gegen TuS Musterstadt" />
              </View>
              <Button title="Anlegen" variant="secondary" disabled={!title.trim()} onPress={() => create()} />
            </Row>
          </View>
          <Row style={{ flexWrap: 'wrap', gap: 8 }}>
            <T size={13} weight="600">Frist:</T>
            {[24, 48, 72].map((h) => (
              <Chip key={h} label={`${h} Std.`} selected={hours === h} onPress={() => setHours(h)} />
            ))}
          </Row>
          <Checkbox checked={praise} onChange={setPraise} label="Spieler*innen sehen ihr Lob (zusammengefasst, ohne Namen)" />
          {!!msg && <T color="danger">{msg}</T>}
        </Card>
      )}

      {!!team && (
        <View style={{ gap: 10 }}>
          <Label color="text">Anfragen</Label>
          {list.error ? <T color="danger">{list.error}</T> : null}
          {(list.data ?? []).map((r) => {
            const rate = r.squad ? r.done / r.squad : 0;
            return (
              <Card key={r.id} onPress={() => router.push({ pathname: '/trainer/feedback/[id]', params: { id: r.id } })} style={{ gap: 8 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T weight="800" style={{ flex: 1 }}>
                    {r.title}
                  </T>
                  <Text style={{ fontFamily: Font.display, fontSize: 22, color: theme.text }}>
                    {r.done}/{r.squad}
                  </Text>
                </Row>
                <View style={{ height: 8, borderRadius: 4, backgroundColor: theme.backgroundSelected }}>
                  <View style={{ width: `${rate * 100}%`, height: 8, borderRadius: 4, backgroundColor: theme.primary }} />
                </View>
                <T size={12} color="textSecondary">
                  {when(r.kickoff)} · {r.open ? deadlineText(r.deadline) : 'abgeschlossen'}
                  {r.feeling != null ? ` · Gefühl Ø ${String(r.feeling).replace('.', ',')}` : ''}
                </T>
              </Card>
            );
          })}
          {list.data && !list.data.length && <T color="textSecondary">Noch keine Anfrage für dieses Team.</T>}
        </View>
      )}

      {!!team && !!overview.data?.length && (
        <Card style={{ gap: 10 }}>
          <Label color="text">Saison im Überblick</Label>
          {never.length > 0 && (
            <View style={{ padding: 12, borderRadius: 12, backgroundColor: theme.backgroundSelected, gap: 4 }}>
              <T size={13} weight="800">
                Intern: noch nie gelobt
              </T>
              <T size={13} color="textSecondary">
                {never.map((p) => p.nickname).join(', ')} – nur für dich sichtbar. Vielleicht im Training gezielt stärken.
              </T>
            </View>
          )}
          {overview.data.map((p) => (
            <Row key={p.player_id} style={{ justifyContent: 'space-between' }}>
              <T weight="700" style={{ flex: 1 }} numberOfLines={1}>
                {p.nickname}
              </T>
              <T size={12} color="textSecondary">
                abgegeben {p.given}/{p.games} · gelobt {p.praised}×
              </T>
              <Button title="Saison" variant="secondary" onPress={() => router.push({ pathname: '/trainer/feedback/spieler/[id]', params: { id: p.player_id, team: team! } })} />
            </Row>
          ))}
        </Card>
      )}

      <ConsentCard />
    </Screen>
  );
}

/** Elterninfo mit Einwilligung – zum Weiterleiten oder Ausdrucken */
function ConsentCard() {
  const [open, setOpen] = useState(false);
  return (
    <Card style={{ gap: 10 }}>
      <Label color="text">Elterninfo & Einwilligung</Label>
      <T size={13} color="textSecondary">
        Textbaustein für die Eltern: was gefragt wird, wer was sieht, Speicherdauer, Rechte. Vor dem Start einmal an die Eltern schicken (Entwurf – bitte vom Verein prüfen lassen).
      </T>
      {open && (
        <T size={13} style={{ padding: 12, borderRadius: 10, backgroundColor: '#F7F5F0' }}>
          {FEEDBACK_CONSENT_TEXT}
        </T>
      )}
      <Row style={{ gap: 8, flexWrap: 'wrap' }}>
        <Button title={open ? 'Text ausblenden' : 'Text anzeigen'} variant="secondary" onPress={() => setOpen(!open)} />
        <Button title="Per WhatsApp teilen" variant="secondary" onPress={() => Linking.openURL(`https://wa.me/?text=${encodeURIComponent(FEEDBACK_CONSENT_TEXT)}`)} />
        <Button title="Teilen …" variant="secondary" onPress={() => Share.share({ message: FEEDBACK_CONSENT_TEXT })} />
      </Row>
    </Card>
  );
}

function FieldLite({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const theme = useTheme();
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={theme.textSecondary}
      accessibilityLabel="Titel der Anfrage"
      maxLength={120}
      style={{ minHeight: 48, borderWidth: 1, borderColor: theme.border, borderRadius: 12, paddingHorizontal: 12, fontFamily: Font.medium, color: theme.text, backgroundColor: theme.backgroundElement }}
    />
  );
}
