import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { Card, Label, Row, T } from '@/components/ui';
import { Font } from '@/constants/theme';
import { CATEGORIES, exercisesFor } from '@/data/exercises';
import { useTheme } from '@/hooks/use-theme';
import type { AgeGroup } from '@/lib/types';

/** Übungstipps passend zu den zwei schwächsten Werten der Spielerkarte */
export function WeakTips({ attributes, group, isGk, goldIds = [] }: { attributes: Record<string, number>; group: AgeGroup; isGk: boolean; goldIds?: string[] }) {
  const theme = useTheme();
  const ranked = CATEGORIES.filter((c) => (isGk ? c.id !== 'kopf' : c.id !== 'torwart'))
    .map((c) => ({ ...c, v: attributes[c.id] ?? 35 }))
    .sort((a, b) => a.v - b.v);
  // Torhüter*innen: immer ein Torwart-Tipp dabei
  const cats = isGk ? [ranked.find((c) => c.id === 'torwart')!, ...ranked.filter((c) => c.id !== 'torwart')].filter(Boolean).slice(0, 2) : ranked.slice(0, 2);
  const all = exercisesFor(group);
  const tips = cats.map((c) => ({ cat: c, ex: all.filter((e) => e.category === c.id && !goldIds.includes(e.id)).slice(0, 2) })).filter((x) => x.ex.length);
  if (!tips.length) return null;
  return (
    <Card style={{ gap: 10 }}>
      <Label color="primary">💡 Deine Übungstipps</Label>
      <T size={13} color="textSecondary">
        Hier holst du am meisten raus: {tips.map((t) => `${t.cat.label} (${t.cat.v})`).join(' und ')}.
      </T>
      {tips.map((t) =>
        t.ex.map((e) => (
          <Pressable
            key={e.id}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/uebung/[id]', params: { id: e.id } })}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14, backgroundColor: theme.backgroundSelected, opacity: pressed ? 0.8 : 1 })}>
            <Text style={{ fontSize: 24 }}>{e.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.text, fontFamily: Font.bold, fontSize: 15 }}>{e.title}</Text>
              <Text style={{ color: theme.textSecondary, fontFamily: Font.medium, fontSize: 12 }}>
                {t.cat.emoji} {t.cat.label}
              </Text>
            </View>
            <Row>
              <Text style={{ color: theme.primary, fontFamily: Font.black, fontSize: 13 }}>Los ›</Text>
            </Row>
          </Pressable>
        )),
      )}
    </Card>
  );
}
