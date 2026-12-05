import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Button, Card, Checkbox, Chip, Field, H, Label, Row, Screen, T, Wrap } from '@/components/ui';
import { Font } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { errorText, supabase } from '@/lib/supabase';

interface Item {
  exercise_id?: string;
  drill_id?: string;
  title: string;
  minutes: number;
  note?: string;
}
interface Lib {
  exercises: { id: string; title: string; category: string; emoji: string }[];
  drills: { id: string; title: string; category: string; minutes: number | null; description: string | null }[];
}
const CATS: Record<string, string> = {
  ballkontrolle: 'Ballkontrolle', dribbling: 'Dribbling', passen: 'Passen', schiessen: 'Schießen', koordination: 'Koordination',
  athletik: 'Athletik', kopf: 'Kopf', torwart: 'Torwart', sonstiges: 'Eigene',
};
const TEMPLATES: { title: string; items: Item[] }[] = [
  { title: 'Aufwärmen', items: [{ title: 'Aufwärmen mit Ball', minutes: 10 }] },
  { title: 'Abschlussspiel', items: [{ title: 'Abschlussspiel', minutes: 20 }] },
  { title: 'Trinkpause', items: [{ title: 'Trinkpause', minutes: 3 }] },
  { title: 'Torwart-Block', items: [{ exercise_id: 'torwart-fangen', title: 'Torwart-Block: Bälle fangen', minutes: 15, note: 'parallel für die Torhüter' }] },
];

/** Trainingsplan mit Übungsbibliothek (Go4Pro-Übungen + eigene Übungen des Vereins) */
export default function Trainingsplan() {
  const { event, team } = useLocalSearchParams<{ event: string; team: string }>();
  const theme = useTheme();
  const [lib, setLib] = useState<Lib>({ exercises: [], drills: [] });
  const [title, setTitle] = useState('Training');
  const [focus, setFocus] = useState('');
  const [items, setItems] = useState<Item[]>([]);
  const [shared, setShared] = useState(true);
  const [cat, setCat] = useState<string>('alle');
  const [newDrill, setNewDrill] = useState(false);
  const [dTitle, setDTitle] = useState('');
  const [dMin, setDMin] = useState('10');
  const [dDesc, setDDesc] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    supabase.rpc('drill_library', { p_team: team }).then(({ data }) => setLib((data as Lib) ?? { exercises: [], drills: [] }));
    supabase.rpc('event_detail', { p_event: event }).then(({ data }) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const p = (data as any)?.plan;
      if (p) {
        setTitle(p.title);
        setFocus(p.focus ?? '');
        setItems(p.items ?? []);
        setShared(p.shared_with_team ?? true);
      }
    });
  }, [event, team]);

  const total = items.reduce((s, x) => s + (x.minutes || 0), 0);
  const cats = useMemo(() => ['alle', ...new Set([...lib.exercises.map((e) => e.category), ...(lib.drills.length ? ['sonstiges'] : [])])], [lib]);
  const add = (it: Item) => setItems((x) => [...x, it]);
  const move = (i: number, d: number) =>
    setItems((x) => {
      const y = [...x];
      const j = i + d;
      if (j < 0 || j >= y.length) return y;
      [y[i], y[j]] = [y[j], y[i]];
      return y;
    });

  const save = async () => {
    setErr('');
    const { error } = await supabase.rpc('save_training_plan', { p_team: team, p_event: event, p_title: title, p_focus: focus, p_items: items, p_shared: shared });
    if (error) return setErr(errorText(error));
    router.back();
  };
  const saveDrill = async () => {
    const { data, error } = await supabase.rpc('save_drill', { p_team: team, p_title: dTitle, p_category: 'sonstiges', p_minutes: parseInt(dMin, 10) || null, p_description: dDesc });
    if (error) return setErr(errorText(error));
    setLib((l) => ({ ...l, drills: [...l.drills, { id: data as string, title: dTitle, category: 'sonstiges', minutes: parseInt(dMin, 10) || null, description: dDesc }] }));
    add({ drill_id: data as string, title: dTitle, minutes: parseInt(dMin, 10) || 10, note: dDesc || undefined });
    setNewDrill(false);
    setDTitle('');
    setDDesc('');
  };

  return (
    <Screen>
      <H size={36}>Trainingsplan</H>
      <Card style={{ gap: 8 }}>
        <Field label="Titel" value={title} onChangeText={setTitle} maxLength={120} />
        <Field label="Schwerpunkt" value={focus} onChangeText={setFocus} placeholder="z. B. Passen in die Tiefe" maxLength={200} />
        <Checkbox checked={shared} onChange={setShared} label="Für Spieler*innen und Eltern sichtbar (sie sehen ihn vor dem Training)" />
      </Card>

      <Card style={{ gap: 8 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Label>Ablauf</Label>
          <T size={13} weight="800" color={total > 120 ? 'danger' : 'primary'}>
            {total} Min.
          </T>
        </Row>
        {items.length === 0 && <T size={13} color="textSecondary">Füge unten Übungen hinzu.</T>}
        {items.map((it, i) => (
          <View key={i} style={{ gap: 6, padding: 10, borderRadius: 12, backgroundColor: theme.backgroundSelected }}>
            <Row style={{ gap: 8 }}>
              <T weight="800" color="primary">
                {i + 1}.
              </T>
              <T weight="700" style={{ flex: 1 }}>
                {it.title}
              </T>
              {[
                ['↑', -1],
                ['↓', 1],
              ].map(([l, d]) => (
                <Pressable key={l as string} accessibilityRole="button" accessibilityLabel={d === -1 ? 'nach oben' : 'nach unten'} onPress={() => move(i, d as number)} style={{ padding: 6 }}>
                  <Text style={{ color: theme.textSecondary, fontFamily: Font.black, fontSize: 16 }}>{l as string}</Text>
                </Pressable>
              ))}
              <Pressable accessibilityRole="button" accessibilityLabel="entfernen" onPress={() => setItems((x) => x.filter((_, j) => j !== i))} style={{ padding: 6 }}>
                <Text style={{ color: theme.danger, fontFamily: Font.black, fontSize: 16 }}>✕</Text>
              </Pressable>
            </Row>
            <Row style={{ gap: 6 }}>
              {[5, 10, 15, 20, 30].map((m) => (
                <Chip key={m} label={`${m}′`} selected={it.minutes === m} onPress={() => setItems((x) => x.map((y, j) => (j === i ? { ...y, minutes: m } : y)))} />
              ))}
            </Row>
          </View>
        ))}
      </Card>

      <Card style={{ gap: 8 }}>
        <Label>Übungsbibliothek</Label>
        <Wrap>
          {TEMPLATES.map((t) => (
            <Chip key={t.title} label={`+ ${t.title}`} onPress={() => t.items.forEach(add)} />
          ))}
        </Wrap>
        <Wrap>
          {cats.map((c) => (
            <Chip key={c} label={c === 'alle' ? 'Alle' : (CATS[c] ?? c)} selected={cat === c} onPress={() => setCat(c)} />
          ))}
        </Wrap>
        <View style={{ gap: 6 }}>
          {lib.exercises
            .filter((e) => cat === 'alle' || e.category === cat)
            .map((e) => (
              <Pressable
                key={e.id}
                accessibilityRole="button"
                accessibilityLabel={`${e.title} hinzufügen`}
                onPress={() => add({ exercise_id: e.id, title: e.title, minutes: 10 })}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 12, backgroundColor: theme.background, opacity: pressed ? 0.7 : 1 })}>
                <Text style={{ fontSize: 18 }}>{e.emoji}</Text>
                <T size={14} style={{ flex: 1 }}>
                  {e.title}
                </T>
                <T size={12} color="primary" weight="800">
                  + 
                </T>
              </Pressable>
            ))}
          {(cat === 'alle' || cat === 'sonstiges') &&
            lib.drills.map((d) => (
              <Pressable
                key={d.id}
                accessibilityRole="button"
                onPress={() => add({ drill_id: d.id, title: d.title, minutes: d.minutes ?? 10, note: d.description ?? undefined })}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 12, backgroundColor: theme.background, opacity: pressed ? 0.7 : 1 })}>
                <Text style={{ fontSize: 18 }}>📝</Text>
                <T size={14} style={{ flex: 1 }}>
                  {d.title} (eigene)
                </T>
                <T size={12} color="primary" weight="800">
                  +
                </T>
              </Pressable>
            ))}
        </View>
        {newDrill ? (
          <View style={{ gap: 8 }}>
            <Field label="Eigene Übung" value={dTitle} onChangeText={setDTitle} placeholder="z. B. 4 gegen 2 im Quadrat" maxLength={80} />
            <Field label="Minuten" value={dMin} onChangeText={setDMin} keyboardType="number-pad" maxLength={3} />
            <Field label="Beschreibung" value={dDesc} onChangeText={setDDesc} multiline maxLength={1500} />
            <Button title="Speichern und hinzufügen" disabled={dTitle.trim().length < 2} onPress={saveDrill} />
          </View>
        ) : (
          <Button title="+ Eigene Übung für den Verein" variant="secondary" onPress={() => setNewDrill(true)} />
        )}
      </Card>
      {!!err && <T style={{ color: theme.danger }}>{err}</T>}
      <Button title="Plan speichern" disabled={title.trim().length < 2} onPress={save} />
    </Screen>
  );
}
