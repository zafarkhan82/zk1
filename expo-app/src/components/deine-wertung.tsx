import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Button, Card, Label, Row, T } from '@/components/ui';
import { Font } from '@/constants/theme';
import { CATEGORIES } from '@/data/exercises';
import { useTheme } from '@/hooks/use-theme';
import { CATEGORY, CATEGORY_ORDER, type Category as RatingCat } from '@/lib/ratings';
import type { Rating } from '@/lib/rating';
import { errorText, supabase } from '@/lib/supabase';

const MIN = 35;
const MAX = 79;
const MONTHS = ['JANUAR', 'FEBRUAR', 'MÄRZ', 'APRIL', 'MAI', 'JUNI', 'JULI', 'AUGUST', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DEZEMBER'];

/** Die sechs Attribute als Balken – mit Strich für „vor 30 Tagen“ und dem Plus seitdem. Nur du gegen dich. */
export function AttributeBars({ rating, isGk }: { rating: Rating; isGk?: boolean }) {
  const theme = useTheme();
  const cats = (isGk ? [...CATEGORIES.filter((c) => c.id === 'torwart'), ...CATEGORIES.filter((c) => c.id !== 'torwart' && c.id !== 'kopf')] : CATEGORIES.filter((c) => c.id !== 'torwart')).slice(0, 6);
  const pos = (v: number) => `${Math.max(0, Math.min(1, (v - MIN) / (MAX - MIN))) * 100}%` as const;
  return (
    <Card style={{ gap: 14 }}>
      <Label color="text">Die sechs Attribute</Label>
      {cats.map((c) => {
        const now = rating.attributes[c.id] ?? MIN;
        const before = rating.attributesMonthAgo?.[c.id];
        const d = before != null ? now - before : null;
        return (
          <View role="img" key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }} accessibilityLabel={`${c.label} ${now}${d != null ? `, ${d >= 0 ? 'plus' : 'minus'} ${Math.abs(d)} seit 30 Tagen` : ''}`}>
            <T size={14} weight="600" style={{ width: 104 }} numberOfLines={1}>
              {c.label}
            </T>
            <View style={{ flex: 1, height: 10, borderRadius: 5, backgroundColor: theme.backgroundSelected, justifyContent: 'center' }}>
              <View style={{ width: pos(now), height: 10, borderRadius: 5, backgroundColor: theme.primary }} />
              {before != null && <View style={{ position: 'absolute', left: pos(before), width: 3, height: 18, marginLeft: -1.5, borderRadius: 2, backgroundColor: theme.text }} />}
            </View>
            <Text style={{ width: 30, textAlign: 'right', fontFamily: Font.display, fontSize: 20, color: theme.text }}>{now}</Text>
            <View style={{ width: 42, alignItems: 'center', paddingVertical: 2, borderRadius: 999, backgroundColor: d != null && d > 0 ? theme.primarySoft : theme.backgroundSelected }}>
              <Text style={{ fontFamily: Font.black, fontSize: 12, color: d != null && d > 0 ? theme.primary : theme.textSecondary }}>{d == null ? '–' : d > 0 ? `+${d}` : d === 0 ? '±0' : `${d}`}</Text>
            </View>
          </View>
        );
      })}
      <Row style={{ gap: 8 }}>
        <View style={{ width: 3, height: 14, borderRadius: 2, backgroundColor: theme.text }} />
        <T size={12} color="textSecondary" style={{ flex: 1 }}>
          Der Strich zeigt deine Karte vor 30 Tagen. Verglichen wird nur mit dir.
        </T>
      </Row>
    </Card>
  );
}

interface Views {
  month: string;
  self: Partial<Record<RatingCat, number>> | null;
  trainer: Partial<Record<RatingCat, number>> | null;
  props: { label: string; n: number }[];
  voters: number;
}

export function useTwoViews(playerId: string | null | undefined) {
  const [data, setData] = useState<Views | null>(null);
  const load = useCallback(async () => {
    if (!playerId) return;
    const { data } = await supabase.rpc('two_views', { p_player: playerId });
    setData((data as Views) ?? null);
  }, [playerId]);
  useEffect(() => {
    load();
  }, [load]);
  return { data, reload: load };
}

/** Sechs Punkte: gefüllt bis zum Wert (halbe Werte als halbe Punkte) */
function Dots({ value, color, onPick, label }: { value: number | null | undefined; color: string; onPick?: (v: number) => void; label: string }) {
  const theme = useTheme();
  return (
    <View role={onPick ? 'radiogroup' : 'img'} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} accessibilityLabel={`${label}: ${value ?? 'noch offen'} von 6`}>
      {[1, 2, 3, 4, 5, 6].map((i) => {
        const full = value != null && value >= i;
        const half = value != null && !full && value >= i - 0.5;
        const dot = (
          <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: full || half ? color : theme.border, overflow: 'hidden', backgroundColor: full ? color : 'transparent' }}>
            {half && <View style={{ width: 9, height: 18, backgroundColor: color }} />}
          </View>
        );
        return onPick ? (
          <Pressable key={i} role="radio" aria-checked={value === i} accessibilityLabel={`${label} ${i} von 6`} hitSlop={4} onPress={() => onPick(i)}>
            {dot}
          </Pressable>
        ) : (
          <View key={i}>{dot}</View>
        );
      })}
    </View>
  );
}

/** Selbstcheck vs. Trainer-Sicht – keine Note, kein Rot. Eltern-Ansicht nur lesend. */
export function TwoViews({ playerId, views, onSaved, canEdit = true }: { playerId: string; views: Views | null; onSaved: () => void; canEdit?: boolean }) {
  const theme = useTheme();
  const trainerColor = '#7DBF97';
  const [draft, setDraft] = useState<Partial<Record<RatingCat, number>>>({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => setDraft(views?.self ?? {}), [views?.self]);
  const month = views ? MONTHS[Number(views.month) - 1] : '';
  const dirty = JSON.stringify(draft) !== JSON.stringify(views?.self ?? {});

  const save = async () => {
    setBusy(true);
    const { error } = await supabase.rpc('save_self_check', { p_player: playerId, p_scores: draft });
    setBusy(false);
    setMsg(error ? errorText(error) : 'Gespeichert – bring es beim nächsten Training mit ins Gespräch.');
    if (!error) onSaved();
  };

  return (
    <Card style={{ gap: 12 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Label color="text">Selbstcheck · Trainer-Sicht</Label>
        {!!month && (
          <View style={{ paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: theme.backgroundSelected }}>
            <Text style={{ fontFamily: Font.label, fontSize: 11, letterSpacing: 1.5, color: theme.textSecondary }}>{month}</Text>
          </View>
        )}
      </Row>
      <Row style={{ gap: 14 }}>
        <Row style={{ gap: 6 }}>
          <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: theme.primary }} />
          <T size={12} weight="600">Deine Sicht</T>
        </Row>
        <Row style={{ gap: 6 }}>
          <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: trainerColor }} />
          <T size={12} weight="600">Trainer*in</T>
        </Row>
      </Row>
      {CATEGORY_ORDER.map((c) => (
        <View key={c} style={{ gap: 6 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T size={14} weight="700">
              {CATEGORY[c].label}
            </T>
            <T size={12} color="textSecondary">
              {draft[c] ?? '–'} · {views?.trainer?.[c] != null ? String(views.trainer[c]).replace('.', ',') : '–'}
            </T>
          </Row>
          <Dots label={`Deine Sicht ${CATEGORY[c].label}`} value={draft[c]} color={theme.primary} onPick={canEdit ? (v) => setDraft((d) => ({ ...d, [c]: v })) : undefined} />
          <Dots label={`Trainer-Sicht ${CATEGORY[c].label}`} value={views?.trainer?.[c]} color={trainerColor} />
        </View>
      ))}
      {!views?.trainer && (
        <T size={12} color="textSecondary">
          Die Trainer-Sicht erscheint, sobald dein Trainer dich in den letzten 30 Tagen bewertet hat.
        </T>
      )}
      <T size={13} color="textSecondary">
        Keine Note, kein Rot – Unterschiede sind Gesprächsstoff fürs Training.
      </T>
      {canEdit && <Button title={busy ? 'Speichere …' : 'Selbstcheck speichern'} disabled={busy || !dirty || !Object.keys(draft).length} onPress={save} />}
      {!!msg && (
        <T size={13} color="primary" weight="600">
          {msg}
        </T>
      )}
    </Card>
  );
}

/** Lob vom Team: nur positiv, erst ab 3 Stimmen, ohne Namen */
export function TeamProps({ views }: { views: Views | null }) {
  const theme = useTheme();
  const props = views?.props ?? [];
  return (
    <Card style={{ gap: 12 }}>
      <Label color="text">Dein Team sagt</Label>
      {props.length ? (
        <Row style={{ flexWrap: 'wrap', gap: 8 }}>
          {props.map((p) => (
            <View key={p.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, backgroundColor: theme.primarySoft }}>
              <Text style={{ fontFamily: Font.bold, fontSize: 14, color: theme.text }}>{p.label}</Text>
              <Text style={{ fontFamily: Font.black, fontSize: 14, color: theme.primary }}>×{p.n}</Text>
            </View>
          ))}
        </Row>
      ) : (
        <T size={14} color="textSecondary">
          Noch nichts sichtbar. Lob erscheint, sobald mindestens 3 Mitspieler*innen dasselbe gesagt haben.
        </T>
      )}
      <T size={12} color="textSecondary">
        Nur positive Nennungen der letzten 30 Tage · sichtbar ab 3 Stimmen · ohne Namen.
      </T>
    </Card>
  );
}
