import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { TIER_STYLE } from '@/components/player-card';
import { Card, H, Label, Row, Screen, T } from '@/components/ui';
import { Font } from '@/constants/theme';
import { CATEGORIES } from '@/data/exercises';
import { useTheme } from '@/hooks/use-theme';
import { TIERS, type Tier } from '@/lib/rating';
import { stars } from '@/lib/ratings';
import { useStore } from '@/lib/store';
import { errorText, supabase } from '@/lib/supabase';

interface Side {
  nickname: string;
  avatar: string | null;
  overall: number;
  tier: Tier;
  attributes: Record<string, number>;
  stars: number | null;
}

/** Freunde vergleichen: zwei Karten nebeneinander (nur im eigenen Team) */
export default function Vergleich() {
  const { other } = useLocalSearchParams<{ other: string }>();
  const { state } = useStore();
  const theme = useTheme();
  const [d, setD] = useState<{ me: Side; other: Side } | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!state.profile) return;
    supabase.rpc('compare_players', { p_me: state.profile.id, p_other: other }).then(({ data, error }) => (error ? setErr(errorText(error)) : setD(data as typeof d)));
  }, [other, state.profile]);
  if (err) return <Screen><T>{err}</T></Screen>;
  if (!d) return <ActivityIndicator color={theme.primary} style={{ marginTop: 60 }} />;

  const Head = ({ s }: { s: Side }) => {
    const t = TIER_STYLE[s.tier];
    return (
      <View style={{ flex: 1, alignItems: 'center', gap: 4 }}>
        <Avatar uri={s.avatar} name={s.nickname} size={64} ring={t.edge} />
        <T weight="800" numberOfLines={1}>
          {s.nickname}
        </T>
        <Text style={{ color: t.edge, fontFamily: Font.number, fontSize: 40 }}>{s.overall}</Text>
        <T size={11} color="textSecondary">
          {TIERS.find((x) => x.id === s.tier)?.label} · ⭐ {stars(s.stars)}
        </T>
      </View>
    );
  };
  const cats = CATEGORIES.filter((c) => d.me.attributes[c.id] != null || d.other.attributes[c.id] != null);
  const lead = cats.filter((c) => (d.me.attributes[c.id] ?? 35) > (d.other.attributes[c.id] ?? 35)).length;
  const behind = cats.filter((c) => (d.other.attributes[c.id] ?? 35) > (d.me.attributes[c.id] ?? 35));
  return (
    <Screen>
      <H size={36}>Vergleich</H>
      <Card style={{ flexDirection: 'row', gap: 12 }}>
        <Head s={d.me} />
        <Text style={{ alignSelf: 'center', color: theme.textSecondary, fontFamily: Font.display, fontSize: 22 }}>VS</Text>
        <Head s={d.other} />
      </Card>
      <Card style={{ gap: 4 }}>
        <T weight="800">Du führst in {lead} von {cats.length} Werten.</T>
        {behind.length > 0 && (
          <T size={13} color="textSecondary">
            {d.other.nickname} ist dir voraus bei {behind.map((c) => c.label).join(', ')} – da kannst du aufholen! 💪
          </T>
        )}
      </Card>
      <Card style={{ gap: 12 }}>
        <Label>Werte</Label>
        {cats.map((c) => {
          const a = d.me.attributes[c.id] ?? 35;
          const b = d.other.attributes[c.id] ?? 35;
          return (
            <View key={c.id} style={{ gap: 4 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T size={13} weight="800" color={a >= b ? 'primary' : 'textSecondary'}>
                  {a}
                </T>
                <T size={13}>
                  {c.emoji} {c.label}
                </T>
                <T size={13} weight="800" color={b > a ? 'primary' : 'textSecondary'}>
                  {b}
                </T>
              </Row>
              <Row style={{ gap: 4 }}>
                <View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: theme.backgroundSelected, alignItems: 'flex-end', overflow: 'hidden' }}>
                  <View style={{ width: `${((a - 35) / 44) * 100}%`, height: 8, backgroundColor: theme.primary }} />
                </View>
                <View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: theme.backgroundSelected, overflow: 'hidden' }}>
                  <View style={{ width: `${((b - 35) / 44) * 100}%`, height: 8, backgroundColor: theme.gold }} />
                </View>
              </Row>
            </View>
          );
        })}
      </Card>
      <T size={12} color="textSecondary" style={{ textAlign: 'center' }}>
        Vergleichen macht Spaß – wichtig ist, dass ihr euch gegenseitig besser macht. 💪
      </T>
    </Screen>
  );
}
