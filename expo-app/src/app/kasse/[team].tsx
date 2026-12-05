import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Button, Card, Chip, Field, H, Label, Num, Row, Screen, T, Wrap } from '@/components/ui';
import { Font } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { errorText, supabase } from '@/lib/supabase';
import { euro } from '@/lib/termine';

interface Book {
  balance_cents: number;
  entries: { id: string; kind: 'einnahme' | 'ausgabe'; title: string; cents: number; on: string }[];
  fees: { id: string; title: string; cents: number; due_on: string | null; dues: { id: string; player: string; paid: boolean; parent_says_paid: boolean }[] }[];
}
const cents = (s: string) => {
  const v = Math.round(parseFloat(s.replace(/\./g, '').replace(',', '.')) * 100);
  return Number.isFinite(v) && v > 0 ? v : null;
};

/** Teamkasse: Einnahmen, Ausgaben, Beiträge pro Kind */
export default function Kasse() {
  const { team, name } = useLocalSearchParams<{ team: string; name?: string }>();
  const theme = useTheme();
  const [b, setB] = useState<Book | null>(null);
  const [kind, setKind] = useState<'einnahme' | 'ausgabe'>('ausgabe');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [fTitle, setFTitle] = useState('');
  const [fAmount, setFAmount] = useState('');
  const [fDue, setFDue] = useState('');
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('team_cashbook', { p_team: team });
    if (error) return setErr(errorText(error));
    setB(data as Book);
  }, [team]);
  useEffect(() => {
    load();
  }, [load]);
  const run = async (name: string, args: Record<string, unknown>) => {
    setErr('');
    const { error } = await supabase.rpc(name, args);
    if (error) return setErr(errorText(error)), false;
    await load();
    return true;
  };
  if (!b) return <Screen><T>{err || 'Lade …'}</T></Screen>;
  return (
    <Screen>
      <H size={36}>Teamkasse{name ? ` · ${name}` : ''}</H>
      <Card style={{ gap: 4, borderColor: b.balance_cents >= 0 ? theme.success : theme.danger, borderWidth: 1 }}>
        <Label>Kassenstand</Label>
        <Num size={48} color={b.balance_cents >= 0 ? 'success' : 'danger'}>
          {euro(b.balance_cents)}
        </Num>
      </Card>

      <Card style={{ gap: 8 }}>
        <Label>Buchung</Label>
        <Wrap>
          <Chip label="− Ausgabe" selected={kind === 'ausgabe'} onPress={() => setKind('ausgabe')} />
          <Chip label="+ Einnahme" selected={kind === 'einnahme'} onPress={() => setKind('einnahme')} />
        </Wrap>
        <Field label="Wofür" value={title} onChangeText={setTitle} placeholder={kind === 'ausgabe' ? 'Bälle, Turniergebühr …' : 'Kuchenverkauf, Spende …'} maxLength={120} />
        <Field label="Betrag in €" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="25,00" />
        <Button
          title="Buchen"
          disabled={title.trim().length < 2 || !cents(amount)}
          onPress={async () => {
            if (await run('add_cash_entry', { p_team: team, p_kind: kind, p_title: title, p_cents: cents(amount), p_on: null })) {
              setTitle('');
              setAmount('');
            }
          }}
        />
      </Card>

      <Card style={{ gap: 10 }}>
        <Label>Beiträge</Label>
        {b.fees.map((f) => {
          const paid = f.dues.filter((d) => d.paid).length;
          return (
            <View key={f.id} style={{ gap: 6, padding: 10, borderRadius: 12, backgroundColor: theme.backgroundSelected }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T weight="700">
                  {f.title} · {euro(f.cents)}
                </T>
                <T size={12} weight="800" color={paid === f.dues.length ? 'success' : 'goldText'}>
                  {paid}/{f.dues.length} bezahlt
                </T>
              </Row>
              <Wrap>
                {f.dues.map((d) => (
                  <Pressable
                    key={d.id}
                    accessibilityRole="button"
                    aria-pressed={d.paid}
                    accessibilityLabel={`${d.player} ${d.paid ? 'bezahlt' : 'offen'}`}
                    onPress={() => run('mark_fee_paid', { p_due: d.id, p_paid: !d.paid })}
                    style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1.5,
                      borderColor: d.paid ? theme.success : d.parent_says_paid ? theme.gold : theme.border, backgroundColor: d.paid ? theme.success + '33' : 'transparent' }}>
                    <Text style={{ color: theme.text, fontFamily: Font.semibold, fontSize: 13 }}>
                      {d.paid ? '✓ ' : d.parent_says_paid ? '💬 ' : ''}
                      {d.player}
                    </Text>
                  </Pressable>
                ))}
              </Wrap>
              <T size={11} color="textSecondary">
                Antippen = bezahlt. 💬 = Eltern melden „überwiesen“.
              </T>
            </View>
          );
        })}
        <Field label="Neuer Beitrag" value={fTitle} onChangeText={setFTitle} placeholder="Saisonbeitrag, Trikotsatz, Turnierfahrt …" maxLength={120} />
        <Row style={{ gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Field label="€ pro Kind" value={fAmount} onChangeText={setFAmount} keyboardType="decimal-pad" placeholder="30,00" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Fällig (JJJJ-MM-TT)" value={fDue} onChangeText={setFDue} placeholder="2027-01-31" maxLength={10} />
          </View>
        </Row>
        <Button
          title="Für alle Kinder anlegen"
          variant="secondary"
          disabled={fTitle.trim().length < 2 || !cents(fAmount) || (!!fDue && !/^\d{4}-\d{2}-\d{2}$/.test(fDue))}
          onPress={async () => {
            if (await run('create_fee', { p_team: team, p_title: fTitle, p_cents: cents(fAmount), p_due: fDue || null })) {
              setFTitle('');
              setFAmount('');
              setFDue('');
            }
          }}
        />
      </Card>

      <Card style={{ gap: 6 }}>
        <Label>Buchungen</Label>
        {b.entries.length === 0 && <T size={13} color="textSecondary">Noch keine Buchungen.</T>}
        {b.entries.map((e) => (
          <Row key={e.id} style={{ gap: 8 }}>
            <T size={12} color="textSecondary">
              {new Date(e.on + 'T12:00:00').toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })}
            </T>
            <T size={14} style={{ flex: 1 }} numberOfLines={1}>
              {e.title}
            </T>
            <T size={14} weight="800" color={e.kind === 'einnahme' ? 'success' : 'danger'}>
              {e.kind === 'einnahme' ? '+' : '−'}
              {euro(e.cents)}
            </T>
            <Pressable accessibilityRole="button" accessibilityLabel="Buchung stornieren" onPress={() => run('cancel_cash_entry', { p_entry: e.id })} style={{ padding: 4 }}>
              <Text style={{ color: theme.textSecondary }}>✕</Text>
            </Pressable>
          </Row>
        ))}
      </Card>
      {!!err && <T style={{ color: theme.danger }}>{err}</T>}
    </Screen>
  );
}
