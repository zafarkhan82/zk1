import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button, Card, Chip, Field, H, Label, Row, Screen, T, Wrap, confirmAction } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { timeAgo } from '@/lib/ratings';
import { errorText, supabase } from '@/lib/supabase';

type Vis = 'privat' | 'trainerteam' | 'eltern';
const VIS: Record<Vis, string> = { privat: '🔒 Nur ich', trainerteam: '👥 Trainerteam', eltern: '👪 Auch Eltern' };
const TOPICS = { allgemein: 'Allgemein', stärke: 'Stärke', entwicklung: 'Entwicklung', gesundheit: 'Gesundheit', verhalten: 'Verhalten', gespräch: 'Gespräch' } as const;
type Topic = keyof typeof TOPICS;
interface Note {
  id: string;
  body: string;
  topic: Topic;
  visibility: Vis;
  at: string;
  author: string;
  mine: boolean;
}

/** Trainer-Notizen pro Spieler*in – privat, fürs Trainerteam oder für die Eltern */
export default function Notizen() {
  const { player, team, name } = useLocalSearchParams<{ player: string; team: string; name?: string }>();
  const theme = useTheme();
  const [list, setList] = useState<Note[]>([]);
  const [body, setBody] = useState('');
  const [vis, setVis] = useState<Vis>('trainerteam');
  const [topic, setTopic] = useState<Topic>('entwicklung');
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    const { data } = await supabase.rpc('player_notes_for', { p_player: player });
    setList((data as Note[]) ?? []);
  }, [player]);
  useEffect(() => {
    load();
  }, [load]);
  const save = async () => {
    setErr('');
    const { error } = await supabase.rpc('add_player_note', { p_player: player, p_team: team, p_body: body, p_visibility: vis, p_topic: topic });
    if (error) return setErr(errorText(error));
    setBody('');
    load();
  };
  return (
    <Screen>
      <H size={36}>Notizen{name ? ` · ${name}` : ''}</H>
      <Card style={{ gap: 8 }}>
        <Wrap>
          {(Object.keys(TOPICS) as Topic[]).map((t) => (
            <Chip key={t} label={TOPICS[t]} selected={topic === t} onPress={() => setTopic(t)} />
          ))}
        </Wrap>
        <Field label="Notiz" value={body} onChangeText={setBody} multiline maxLength={2000} placeholder="z. B. Schwacher Fuß deutlich besser, Kopfball üben" />
        <Label>Wer sieht das?</Label>
        <Wrap>
          {(Object.keys(VIS) as Vis[]).map((v) => (
            <Chip key={v} label={VIS[v]} selected={vis === v} onPress={() => setVis(v)} />
          ))}
        </Wrap>
        {vis === 'eltern' && <T size={12} style={{ color: theme.goldText }}>Eltern und das Kind sehen diese Notiz. Bitte freundlich und konkret formulieren.</T>}
        {topic === 'gesundheit' && <T size={12} color="textSecondary">Gesundheitsdaten sind besonders geschützt – nur das Nötigste notieren.</T>}
        {!!err && <T size={13} style={{ color: theme.danger }}>{err}</T>}
        <Button title="Notiz speichern" disabled={body.trim().length < 2} onPress={save} />
      </Card>
      {list.map((n) => (
        <Card key={n.id} style={{ gap: 6 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T size={12} weight="700" color="primary">
              {TOPICS[n.topic]} · {VIS[n.visibility]}
            </T>
            <T size={11} color="textSecondary">
              {timeAgo(n.at)}
            </T>
          </Row>
          <T size={14}>{n.body}</T>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <T size={11} color="textSecondary">
              {n.author}
            </T>
            {n.mine && (
              <Button
                title="Löschen"
                variant="secondary"
                style={{ minHeight: 30, paddingHorizontal: 10 }}
                onPress={() => confirmAction('Notiz löschen?', '', async () => (await supabase.rpc('delete_player_note', { p_note: n.id }), load()), 'Löschen')}
              />
            )}
          </View>
        </Card>
      ))}
    </Screen>
  );
}
