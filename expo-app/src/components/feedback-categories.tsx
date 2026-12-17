import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { Button, Card, Checkbox, Chip, Label, Row, T } from '@/components/ui';
import { Font } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useRpc } from '@/lib/feedback';
import { errorText, supabase } from '@/lib/supabase';

interface Item {
  id: string;
  kind: 'staerke' | 'entwicklung';
  code: string;
  label: string;
  icon: string;
  sort: number;
  active: boolean;
}

/** Verwaltung: Stärken und Entwicklungsthemen für „Feedback nach dem Spiel“ (pro Verein) */
export function FeedbackCategories({ clubId }: { clubId: string }) {
  const theme = useTheme();
  const cats = useRpc<{ own: boolean; items: Item[] }>('feedback_categories_for', { p_club: clubId });
  const [kind, setKind] = useState<Item['kind']>('staerke');
  const [label, setLabel] = useState('');
  const [icon, setIcon] = useState('');
  const [msg, setMsg] = useState('');
  const items = (cats.data?.items ?? []).filter((c) => c.kind === kind);

  const save = async (c: Partial<Item> & { label: string }) => {
    setMsg('');
    const { error } = await supabase.rpc('save_feedback_category', {
      p_club: clubId,
      p_kind: c.kind ?? kind,
      p_code: c.code ?? '',
      p_label: c.label,
      p_icon: c.icon ?? '',
      p_sort: c.sort ?? items.length + 1,
      p_active: c.active ?? true,
    });
    if (error) return setMsg(errorText(error));
    cats.reload();
  };

  const input = { minHeight: 44, borderWidth: 1, borderColor: theme.border, borderRadius: 10, paddingHorizontal: 10, fontFamily: Font.medium, color: theme.text, backgroundColor: theme.backgroundElement } as const;

  return (
    <Card style={{ gap: 12 }}>
      <Label color="text">Feedback nach dem Spiel – Auswahl</Label>
      <T size={13} color="textSecondary">
        {cats.data?.own ? 'Euer Verein nutzt eine eigene Liste.' : 'Ihr nutzt die Standardliste. Mit der ersten Änderung wird sie als eigene Vereinsliste übernommen.'} Ausgeschaltete Punkte verschwinden aus neuen Feedbacks; alte Antworten bleiben lesbar.
      </T>
      <Row style={{ gap: 8 }}>
        <Chip label="Stärken" selected={kind === 'staerke'} onPress={() => setKind('staerke')} />
        <Chip label="Woran arbeiten" selected={kind === 'entwicklung'} onPress={() => setKind('entwicklung')} />
      </Row>
      {cats.error ? <T color="danger">{cats.error}</T> : null}
      {items.map((c) => (
        <CatRow key={c.id} item={c} onSave={save} />
      ))}
      <View style={{ gap: 6 }}>
        <Label>Neu</Label>
        <Row style={{ gap: 8 }}>
          <TextInput value={icon} onChangeText={(t) => setIcon(t.slice(0, 4))} placeholder="🙂" accessibilityLabel="Symbol" style={[input, { width: 56, textAlign: 'center' }]} />
          <TextInput value={label} onChangeText={setLabel} maxLength={40} placeholder="z. B. Umschaltspiel" placeholderTextColor={theme.textSecondary} accessibilityLabel="Bezeichnung" style={[input, { flex: 1 }]} />
          <Button
            title="Hinzufügen"
            disabled={label.trim().length < 2}
            onPress={async () => {
              await save({ label: label.trim(), icon });
              setLabel('');
              setIcon('');
            }}
          />
        </Row>
      </View>
      {!!msg && <T color="danger">{msg}</T>}
    </Card>
  );
}

function CatRow({ item, onSave }: { item: Item; onSave: (c: Item) => void }) {
  const theme = useTheme();
  const [label, setLabel] = useState(item.label);
  const [icon, setIcon] = useState(item.icon);
  const dirty = label.trim() !== item.label || icon !== item.icon;
  const input = { minHeight: 40, borderWidth: 1, borderColor: theme.border, borderRadius: 10, paddingHorizontal: 8, fontFamily: Font.medium, color: theme.text, backgroundColor: theme.backgroundElement } as const;
  return (
    <View style={{ gap: 6, paddingVertical: 6, borderBottomWidth: 1, borderColor: theme.border, opacity: item.active ? 1 : 0.75 }}>
      <Row style={{ gap: 8 }}>
        <TextInput value={icon} onChangeText={(t) => setIcon(t.slice(0, 4))} accessibilityLabel={`Symbol ${item.label}`} style={[input, { width: 52, textAlign: 'center' }]} />
        <TextInput value={label} onChangeText={setLabel} maxLength={40} accessibilityLabel={`Bezeichnung ${item.label}`} style={[input, { flex: 1 }]} />
        {dirty && <Button title="Speichern" onPress={() => onSave({ ...item, label: label.trim(), icon })} />}
      </Row>
      <Checkbox checked={item.active} onChange={(v) => onSave({ ...item, active: v })} label="Aktiv" />
    </View>
  );
}
