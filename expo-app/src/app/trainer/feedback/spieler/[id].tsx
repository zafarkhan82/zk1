import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Share, Text, View } from 'react-native';

import { PrivacyLine } from '@/components/feedback-flow';
import { Button, Card, H, Label, Row, Screen, T } from '@/components/ui';
import { Font } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { catLabel, useRpc, type FbSeason } from '@/lib/feedback';
import { FEELINGS } from '@/lib/feedback-logic';
import { errorText, supabase } from '@/lib/supabase';

/** Saison einer Spieler*in: Sicht des Teams vs. Selbstsicht, Entwicklungswünsche, Export/Löschen */
export default function FeedbackSeason() {
  const { id, team } = useLocalSearchParams<{ id: string; team: string }>();
  const theme = useTheme();
  const season = useRpc<FbSeason>('feedback_player_season', id && team ? { p_player: String(id), p_team: String(team) } : null);
  const [msg, setMsg] = useState('');
  const [confirm, setConfirm] = useState(false);

  if (season.error) return <Screen><T color="danger">{season.error}</T></Screen>;
  const d = season.data;
  if (!d) return <ActivityIndicator color={theme.primary} style={{ marginTop: 80 }} />;
  const strong = d.categories.filter((c) => c.kind === 'staerke');
  const maxBoth = Math.max(1, ...Object.values(d.from_team), ...Object.values(d.self_good));

  const exportData = async () => {
    const { data, error } = await supabase.rpc('feedback_export', { p_player: String(id) });
    if (error) return setMsg(errorText(error));
    const json = JSON.stringify(data, null, 2);
    if (typeof document !== 'undefined') {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      a.download = `feedback-${d.nickname.replace(/\W+/g, '_')}.json`;
      a.click();
      setMsg('Export heruntergeladen.');
    } else await Share.share({ message: json });
  };
  const remove = async () => {
    const { data, error } = await supabase.rpc('feedback_delete_player', { p_player: String(id) });
    if (error) return setMsg(errorText(error));
    setConfirm(false);
    setMsg(`${data ?? 0} Einträge gelöscht.`);
    season.reload();
  };

  const played = d.games.filter((g) => g.in_squad);
  const given = played.filter((g) => g.feeling != null);

  return (
    <Screen>
      <Label>Saison · nur für das Trainerteam</Label>
      <H size={32}>{d.nickname}</H>
      <T color="textSecondary">
        {played.length} Spiele im Kader · {given.length} Feedbacks abgegeben · {played.reduce((n, g) => n + g.praised, 0)}× gelobt
      </T>

      <Card style={{ gap: 10 }}>
        <Label color="text">Sicht des Teams vs. Selbstsicht</Label>
        <Row style={{ gap: 14 }}>
          <Legend color={theme.primary} text="Lob vom Team" />
          <Legend color={theme.gold} text="Selbst: lief gut" />
        </Row>
        {strong.map((c) => {
          const a = d.from_team[c.code] ?? 0;
          const b = d.self_good[c.code] ?? 0;
          if (!a && !b) return null;
          return (
            <View key={c.code} role="img" accessibilityLabel={`${c.label}: Team ${a}, selbst ${b}`} style={{ gap: 4 }}>
              <T size={13} weight="700">
                {c.icon} {c.label}
              </T>
              <View style={{ height: 8, borderRadius: 4, backgroundColor: theme.backgroundSelected }}>
                <View style={{ width: `${(a / maxBoth) * 100}%`, height: 8, borderRadius: 4, backgroundColor: theme.primary }} />
              </View>
              <View style={{ height: 8, borderRadius: 4, backgroundColor: theme.backgroundSelected }}>
                <View style={{ width: `${(b / maxBoth) * 100}%`, height: 8, borderRadius: 4, backgroundColor: theme.gold }} />
              </View>
            </View>
          );
        })}
        {!Object.keys(d.from_team).length && !Object.keys(d.self_good).length && <T size={13} color="textSecondary">Noch keine Angaben.</T>}
      </Card>

      <Card style={{ gap: 8 }}>
        <Label color="text">Woran möchte {d.nickname} arbeiten?</Label>
        {Object.entries(d.self_work)
          .sort((a, b) => b[1] - a[1])
          .map(([c, n]) => (
            <Row key={c} style={{ justifyContent: 'space-between' }}>
              <T>{catLabel(d.categories, c)}</T>
              <Text style={{ fontFamily: Font.bold, color: theme.text }}>{n}×</Text>
            </Row>
          ))}
        {!Object.keys(d.self_work).length && <T size={13} color="textSecondary">Noch keine Wünsche.</T>}
      </Card>

      <Card style={{ gap: 8 }}>
        <Label color="text">Spiele</Label>
        {d.games.map((g, i) => (
          <View key={i} style={{ paddingVertical: 6, borderBottomWidth: 1, borderColor: theme.border, gap: 2 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T weight="700" style={{ flex: 1 }}>
                {g.title}
              </T>
              <T size={13}>{g.feeling != null ? `${FEELINGS.find((f) => f.v === g.feeling)?.emoji} ${g.feeling}/5` : g.in_squad ? 'kein Feedback' : 'nicht im Kader'}</T>
            </Row>
            <T size={12} color="textSecondary">
              {new Date(g.kickoff).toLocaleDateString('de-DE')} · gelobt {g.praised}×
            </T>
            {!!g.note && <T size={13}>„{g.note}“</T>}
          </View>
        ))}
      </Card>

      <Card style={{ gap: 10 }}>
        <Label color="text">Datenschutz</Label>
        <T size={13} color="textSecondary">
          Auf Wunsch der Familie: alle Feedback-Daten dieses Kindes exportieren (geschrieben und erhalten) oder endgültig löschen.
        </T>
        <Button title="Daten exportieren (JSON)" variant="secondary" onPress={exportData} />
        {confirm ? (
          <Row style={{ gap: 8 }}>
            <Button title="Ja, endgültig löschen" variant="danger" onPress={remove} style={{ flex: 1 }} />
            <Button title="Abbrechen" variant="secondary" onPress={() => setConfirm(false)} style={{ flex: 1 }} />
          </Row>
        ) : (
          <Button title="Alle Feedback-Daten löschen" variant="danger" onPress={() => setConfirm(true)} />
        )}
        {!!msg && (
          <T size={13} weight="600" color="primary">
            {msg}
          </T>
        )}
      </Card>
      <PrivacyLine text="Diese Seite sehen nur Trainer*innen des Teams. Bitte keine Ranglisten daraus machen – es geht um Entwicklung." />
    </Screen>
  );
}

function Legend({ color, text }: { color: string; text: string }) {
  return (
    <Row style={{ gap: 6 }}>
      <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: color }} />
      <T size={12} weight="600">
        {text}
      </T>
    </Row>
  );
}
