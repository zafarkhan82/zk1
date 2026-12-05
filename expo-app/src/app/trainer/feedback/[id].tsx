import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, Share, Text, TextInput, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { PrivacyLine } from '@/components/feedback-flow';
import { Button, Card, Checkbox, Chip, H, Label, Row, Screen, T } from '@/components/ui';
import { Font } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { catLabel, groupLink, personalLink, useRpc, type FbReport, type FbStatus } from '@/lib/feedback';
import { deadlineText, FEELINGS } from '@/lib/feedback-logic';
import { errorText, supabase } from '@/lib/supabase';

const POSITIONS = ['Tor', 'Abwehr', 'Mittelfeld', 'Sturm'];
const when = (iso: string) => new Date(iso).toLocaleString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

function whatsapp(text: string) {
  Linking.openURL(`https://wa.me/?text=${encodeURIComponent(text)}`);
}

/** Eine Anfrage: teilen, Rücklauf, Kader, Auswertung, Einstellungen */
export default function FeedbackRequest() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const status = useRpc<FbStatus>('feedback_status', id ? { p_request: String(id) } : null);
  const report = useRpc<FbReport>('feedback_report', id ? { p_request: String(id) } : null);
  const [tab, setTab] = useState<'ruecklauf' | 'auswertung' | 'kader' | 'einstellungen'>('ruecklauf');
  const [showLinks, setShowLinks] = useState(false);
  const [msg, setMsg] = useState('');

  if (status.error) return <Screen><T color="danger">{status.error}</T></Screen>;
  const s = status.data;
  if (!s) return <ActivityIndicator color={theme.primary} style={{ marginTop: 80 }} />;
  const r = s.request;
  const done = s.squad.filter((x) => x.done).length;
  const link = groupLink(r.id);
  const reload = () => {
    status.reload();
    report.reload();
  };
  const rpc = async (fn: string, args: Record<string, unknown>, ok?: string) => {
    setMsg('');
    const { error } = await supabase.rpc(fn, args);
    if (error) return setMsg(errorText(error));
    if (ok) setMsg(ok);
    reload();
  };
  const copy = async (text: string) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        return setMsg('Link kopiert.');
      }
    } catch {
      /* weiter mit Teilen */
    }
    await Share.share({ message: text });
  };
  const groupText = `⚽ Feedback nach dem Spiel „${r.title}“: Wie war's für dich? Dauert unter einer Minute – bis ${when(r.deadline)}.\n${link}\n(Öffnen in der Go4Pro-App. Nur das Trainerteam sieht die Antworten.)`;

  return (
    <Screen>
      <Label>{r.team}</Label>
      <H size={30}>{r.title}</H>
      <T color="textSecondary">
        {when(r.kickoff)} · {r.open ? `Frist ${when(r.deadline)} (${deadlineText(r.deadline)})` : 'Frist abgelaufen'}
      </T>

      <Card style={{ gap: 12 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Label color="text">Rücklauf</Label>
          <Text style={{ fontFamily: Font.display, fontSize: 28, color: theme.text }}>
            {done}/{s.squad.length}
          </Text>
        </Row>
        <View role="img" accessibilityLabel={`${done} von ${s.squad.length} haben abgegeben`} style={{ height: 10, borderRadius: 5, backgroundColor: theme.backgroundSelected }}>
          <View style={{ width: `${s.squad.length ? (done / s.squad.length) * 100 : 0}%`, height: 10, borderRadius: 5, backgroundColor: theme.primary }} />
        </View>
        {r.open && (
          <>
            <Row style={{ gap: 8, flexWrap: 'wrap' }}>
              <Button title="Per WhatsApp teilen" onPress={() => whatsapp(groupText)} style={{ flexGrow: 1 }} />
              <Button title="Link kopieren" variant="secondary" onPress={() => copy(link)} style={{ flexGrow: 1 }} />
            </Row>
            <Row style={{ gap: 14, alignItems: 'center' }}>
              <View style={{ padding: 8, backgroundColor: '#fff', borderRadius: 8 }} accessibilityLabel="QR-Code zum Feedback-Link" role="img">
                <QRCode value={link} size={112} color="#10231A" backgroundColor="#FFFFFF" />
              </View>
              <T size={13} color="textSecondary" style={{ flex: 1 }}>
                Gruppen-Link für Spieler*innen mit App-Zugang. Wer keinen Zugang hat, bekommt unten einen persönlichen Link (ohne Passwort, nur für dieses Spiel).
              </T>
            </Row>
          </>
        )}
      </Card>

      <Row style={{ flexWrap: 'wrap', gap: 8 }}>
        <Chip label="Rücklauf" selected={tab === 'ruecklauf'} onPress={() => setTab('ruecklauf')} />
        <Chip label="Auswertung" selected={tab === 'auswertung'} onPress={() => setTab('auswertung')} />
        <Chip label="Kader" selected={tab === 'kader'} onPress={() => setTab('kader')} />
        <Chip label="Einstellungen" selected={tab === 'einstellungen'} onPress={() => setTab('einstellungen')} />
      </Row>
      {!!msg && (
        <T size={13} weight="600" color="primary">
          {msg}
        </T>
      )}

      {tab === 'ruecklauf' && (
        <Card style={{ gap: 10 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Label color="text">Wer hat abgegeben?</Label>
            {r.open && <Checkbox checked={showLinks} onChange={setShowLinks} label="Persönliche Links" />}
          </Row>
          {s.squad.map((p) => (
            <View key={p.player_id} style={{ gap: 6, paddingVertical: 6, borderBottomWidth: 1, borderColor: theme.border }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T weight="700" style={{ flex: 1 }}>
                  {p.nickname}
                </T>
                <View style={{ paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: p.done ? theme.primarySoft : theme.backgroundSelected }}>
                  <Text style={{ fontFamily: Font.bold, fontSize: 12, color: p.done ? theme.primary : theme.textSecondary }}>{p.done ? '✓ abgegeben' : 'offen'}</Text>
                </View>
              </Row>
              {showLinks && r.open && !p.done && (
                <Row style={{ gap: 8, flexWrap: 'wrap' }}>
                  <Button
                    title="WhatsApp"
                    variant="secondary"
                    onPress={() => whatsapp(`Hallo! Hier ist der persönliche Feedback-Link für ${p.nickname} zum Spiel „${r.title}“ (bis ${when(r.deadline)}, ohne Passwort, bitte nicht weitergeben):\n${personalLink(p.token)}`)}
                  />
                  <Button title="Link kopieren" variant="secondary" onPress={() => copy(personalLink(p.token))} />
                </Row>
              )}
            </View>
          ))}
          {showLinks && <T size={12} color="textSecondary">Persönliche Links gelten nur für dieses Kind und dieses Spiel bis zur Frist. Bitte einzeln an die Familie schicken, nicht in die Gruppe.</T>}
        </Card>
      )}

      {tab === 'auswertung' && <ReportView data={report.data} error={report.error} />}

      {tab === 'kader' && (
        <Card style={{ gap: 10 }}>
          <Label color="text">Kader für dieses Spiel</Label>
          <T size={13} color="textSecondary">
            Nur wer im Kader ist, kann Feedback geben und gelobt werden. Position und Nummer sortieren die Liste für die Kinder.
          </T>
          {s.team_players.map((tp) => {
            const sq = s.squad.find((x) => x.player_id === tp.player_id);
            return (
              <SquadRow
                key={tp.player_id}
                name={tp.nickname}
                inSquad={!!sq}
                position={sq?.position ?? null}
                jersey={sq?.jersey ?? null}
                onToggle={(v) => rpc('set_feedback_squad', { p_request: r.id, p_player: tp.player_id, p_in: v })}
                onSet={(pos, j) => rpc('set_feedback_squad', { p_request: r.id, p_player: tp.player_id, p_in: true, p_position: pos, p_jersey: j })}
              />
            );
          })}
        </Card>
      )}

      {tab === 'einstellungen' && (
        <Card style={{ gap: 14 }}>
          <Checkbox
            checked={r.show_praise}
            onChange={(v) => rpc('update_feedback_request', { p_request: r.id, p_show_praise: v }, v ? 'Spieler*innen sehen jetzt ihr Lob (zusammengefasst, ohne Namen).' : 'Lob ist für Spieler*innen ausgeblendet.')}
            label="Spieler*innen sehen ihr Lob (zusammengefasst, ohne Namen)"
          />
          <View style={{ gap: 6 }}>
            <Label>Frist</Label>
            <Row style={{ gap: 8, flexWrap: 'wrap' }}>
              <Button title="+24 Std." variant="secondary" onPress={() => rpc('update_feedback_request', { p_request: r.id, p_deadline: new Date(Math.max(Date.now(), new Date(r.deadline).getTime()) + 86400000).toISOString() }, 'Frist verlängert.')} />
              {r.open && <Button title="Jetzt beenden" variant="secondary" onPress={() => rpc('update_feedback_request', { p_request: r.id, p_deadline: new Date().toISOString() }, 'Anfrage beendet.')} />}
            </Row>
          </View>
          <View style={{ gap: 6 }}>
            <Label>Aufbewahrung</Label>
            <T size={13} color="textSecondary">
              Wird am {new Date(r.retain_until).toLocaleDateString('de-DE')} automatisch gelöscht.
            </T>
            <Row style={{ gap: 8, flexWrap: 'wrap' }}>
              {[
                { label: 'Saisonende', d: seasonEnd(r.kickoff) },
                { label: '+1 Jahr', d: plusDays(r.kickoff, 365) },
                { label: '3 Monate', d: plusDays(r.kickoff, 90) },
              ].map((o) => (
                <Chip key={o.label} label={o.label} selected={r.retain_until === o.d} onPress={() => rpc('update_feedback_request', { p_request: r.id, p_retain_until: o.d }, 'Aufbewahrung geändert.')} />
              ))}
            </Row>
          </View>
          <Button
            title="Anfrage und alle Antworten löschen"
            variant="danger"
            onPress={async () => {
              const { error } = await supabase.rpc('delete_feedback_request', { p_request: r.id });
              if (error) return setMsg(errorText(error));
              router.replace({ pathname: '/trainer/feedback', params: { team: r.team_id } });
            }}
          />
        </Card>
      )}
      <PrivacyLine text="Antworten sind nur für das Trainerteam dieses Teams. Kein Tracking, keine Weitergabe. Lob sehen Kinder höchstens zusammengefasst und ohne Namen." />
    </Screen>
  );
}

function seasonEnd(iso: string) {
  const d = new Date(iso);
  const y = d.getMonth() >= 7 ? d.getFullYear() + 1 : d.getFullYear();
  return `${y}-07-31`;
}
function plusDays(iso: string, n: number) {
  return new Date(new Date(iso).getTime() + n * 86400000).toISOString().slice(0, 10);
}

function SquadRow({ name, inSquad, position, jersey, onToggle, onSet }: { name: string; inSquad: boolean; position: string | null; jersey: number | null; onToggle: (v: boolean) => void; onSet: (pos: string | null, jersey: number | null) => void }) {
  const theme = useTheme();
  const [num, setNum] = useState(jersey != null ? String(jersey) : '');
  return (
    <View style={{ gap: 6, paddingVertical: 6, borderBottomWidth: 1, borderColor: theme.border }}>
      <Checkbox checked={inSquad} onChange={onToggle} label={name} />
      {inSquad && (
        <Row style={{ flexWrap: 'wrap', gap: 6 }}>
          {POSITIONS.map((p) => (
            <Chip key={p} label={p} selected={position === p} onPress={() => onSet(p, null)} />
          ))}
          <TextInput
            value={num}
            onChangeText={(t) => setNum(t.replace(/\D/g, '').slice(0, 2))}
            onBlur={() => num && Number(num) !== jersey && onSet(null, Number(num))}
            keyboardType="number-pad"
            placeholder="#"
            placeholderTextColor={theme.textSecondary}
            accessibilityLabel={`Rückennummer ${name}`}
            style={{ width: 56, minHeight: 40, borderWidth: 1, borderColor: theme.border, borderRadius: 10, textAlign: 'center', fontFamily: Font.bold, color: theme.text }}
          />
        </Row>
      )}
    </View>
  );
}

function Bar({ label, n, max }: { label: string; n: number; max: number }) {
  const theme = useTheme();
  return (
    <View role="img" accessibilityLabel={`${label}: ${n}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <T size={13} style={{ width: 150 }} numberOfLines={1}>
        {label}
      </T>
      <View style={{ flex: 1, height: 10, borderRadius: 5, backgroundColor: theme.backgroundSelected }}>
        <View style={{ width: `${max ? (n / max) * 100 : 0}%`, height: 10, borderRadius: 5, backgroundColor: theme.primary }} />
      </View>
      <Text style={{ width: 24, textAlign: 'right', fontFamily: Font.bold, color: theme.text }}>{n}</Text>
    </View>
  );
}

function Counts({ title, counts, cats }: { title: string; counts: Record<string, number>; cats: FbReport['categories'] }) {
  const rows = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const max = rows[0]?.[1] ?? 0;
  return (
    <Card style={{ gap: 8 }}>
      <Label color="text">{title}</Label>
      {rows.length ? rows.map(([c, n]) => <Bar key={c} label={catLabel(cats, c)} n={n} max={max} />) : <T size={13} color="textSecondary">Noch keine Angaben.</T>}
    </Card>
  );
}

function ReportView({ data, error }: { data: FbReport | null; error: string }) {
  const theme = useTheme();
  const [open, setOpen] = useState<string | null>(null);
  if (error) return <T color="danger">{error}</T>;
  if (!data) return <ActivityIndicator color={theme.primary} />;
  if (!data.count) return <T color="textSecondary">Noch keine Antworten. Die Auswertung erscheint mit dem ersten Feedback.</T>;
  const maxF = Math.max(...Object.values(data.feelings));
  const maxS = data.strengths[0]?.n ?? 0;
  return (
    <View style={{ gap: 12 }}>
      <Card style={{ gap: 8 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Label color="text">Gefühl im Team</Label>
          <Text style={{ fontFamily: Font.display, fontSize: 28, color: theme.text }}>Ø {String(data.feeling ?? '–').replace('.', ',')}</Text>
        </Row>
        {FEELINGS.slice()
          .reverse()
          .map((f) => (
            <Bar key={f.v} label={`${f.emoji} ${f.label}`} n={data.feelings[String(f.v)] ?? 0} max={maxF} />
          ))}
      </Card>
      <Card style={{ gap: 8 }}>
        <Label color="text">Top-Stärken (Lob der Mitspieler*innen)</Label>
        {data.strengths.slice(0, 5).map((x) => (
          <Bar key={x.code} label={catLabel(data.categories, x.code)} n={x.n} max={maxS} />
        ))}
      </Card>
      <Card style={{ gap: 8 }}>
        <Label color="text">Lob pro Spieler*in</Label>
        {data.praise.map((p) => (
          <Pressable key={p.player_id} accessibilityRole="button" accessibilityLabel={`${p.nickname}: ${p.n} mal gelobt`} onPress={() => setOpen(open === p.player_id ? null : p.player_id)} style={{ paddingVertical: 6, gap: 4 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T weight="700" style={{ flex: 1 }}>
                {p.nickname}
              </T>
              <T size={13} color={p.n ? 'text' : 'textSecondary'} weight="700">
                {p.n}× {p.season_praise === 0 ? '· noch nie gelobt' : `· Saison ${p.season_praise}×`}
              </T>
            </Row>
            {open === p.player_id && (
              <T size={13} color="textSecondary">
                {Object.entries(p.strengths)
                  .map(([c, n]) => `${catLabel(data.categories, c)} ×${n}`)
                  .join(' · ') || 'Kein Lob in diesem Spiel.'}
              </T>
            )}
          </Pressable>
        ))}
      </Card>
      <Counts title="Was lief gut? (Selbstsicht)" counts={data.self_good} cats={data.categories} />
      <Counts title="Woran arbeiten? (Wünsche)" counts={data.self_work} cats={data.categories} />
      <Card style={{ gap: 8 }}>
        <Label color="text">Nachrichten</Label>
        {data.notes.length ? (
          data.notes.map((n, i) => (
            <View key={i} style={{ padding: 10, borderRadius: 10, backgroundColor: theme.backgroundSelected }}>
              <T size={13} weight="700">
                {n.nickname} {FEELINGS.find((f) => f.v === n.feeling)?.emoji}
              </T>
              <T size={14}>{n.note}</T>
            </View>
          ))
        ) : (
          <T size={13} color="textSecondary">Keine Nachrichten.</T>
        )}
      </Card>
    </View>
  );
}
