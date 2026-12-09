import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Icon } from '@/components/icons';
import { Card, Chip, Grid, H, Screen, T, Wrap } from '@/components/ui';
import { NavyHeader, NavyPill } from '@/components/clean';
import { Font } from '@/constants/theme';
import { CATEGORIES, exercisesFor, targetFor } from '@/data/exercises';
import { useLayout } from '@/hooks/use-layout';
import { useTheme } from '@/hooks/use-theme';
import { bestLevel } from '@/lib/game';
import { bestValue, todayMission } from '@/lib/mission';
import { useStore } from '@/lib/store';
import type { Category, Level } from '@/lib/types';

const ORDER: Level[] = ['bronze', 'silber', 'gold'];

export default function Training() {
  const { state, group, premium } = useStore();
  const theme = useTheme();
  const { side } = useLayout();
  const [cat, setCat] = useState<Category | 'alle'>('alle');
  const all = exercisesFor(group);
  const list = all.filter((e) => cat === 'alle' || e.category === cat);
  const isGk = state.profile?.position === 'Tor';
  const { mission } = todayMission(state, group, premium);
  const missionCat = CATEGORIES.find((c) => c.id === mission.category);
  const best = bestValue(state.logs, mission);
  const reachedLevel = ORDER.filter((l) => best != null && (mission.lowerIsBetter ? best <= targetFor(mission, l, group) : best >= targetFor(mission, l, group))).length;
  const nextGoal = targetFor(mission, ORDER[Math.min(reachedLevel, 2)], group);
  const fmt = (n: number) => String(n).replace('.', ',');
  // Torwart immer anbieten (auch Ersatztorhüter*innen) – für Torhüter*innen an erster Stelle
  const cats = [...CATEGORIES].sort((a, b) => (isGk ? Number(b.id === 'torwart') - Number(a.id === 'torwart') : 0)).filter((c) => all.some((e) => e.category === c.id));

  return (
    <Screen
      wide
      header={
        <NavyHeader>
          <Text style={{ fontFamily: Font.display, fontSize: 44, lineHeight: 46, color: '#FFFFFF', textTransform: 'uppercase' }}>Training</Text>
          <Wrap>
            <NavyPill text={`${mission.minutes} Min. heute`} />
          </Wrap>
        </NavyHeader>
      }>
      {/* ───────── Heute: eine Übung, ein Ziel, ein Knopf ───────── */}
      <Card style={{ gap: 10, padding: 20 }}>
        <T size={14} weight="700" color="primary">
          {missionCat?.emoji} Deine Übung für heute
        </T>
        <H size={34}>{mission.title}</H>
        <T size={15} color="textSecondary">
          {mission.minutes} Minuten · Du brauchst: {mission.equipment}
        </T>
        {mission.measure !== 'check' && (
          <View style={{ gap: 4, padding: 14, borderRadius: 14, backgroundColor: theme.primarySoft }}>
            <T size={16} weight="800">
              🎯 Ziel: {fmt(nextGoal)} {mission.unit}
            </T>
            <T size={14} color="textSecondary">
              {best == null ? 'Du hast diese Übung noch nicht gemacht.' : `Dein Rekord: ${fmt(best)}`}
            </T>
          </View>
        )}
      </Card>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Los geht's: ${mission.title}`}
        onPress={() => router.push({ pathname: '/uebung/[id]', params: { id: mission.id } })}
        style={({ pressed }) => ({ minHeight: 62, borderRadius: 18, backgroundColor: theme.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, opacity: pressed ? 0.88 : 1 })}>
        <Icon.Play size={20} color={theme.primaryText} />
        <Text style={{ color: theme.primaryText, fontFamily: Font.black, fontSize: 20 }}>Los geht&apos;s</Text>
      </Pressable>

      <H size={26} style={{ marginTop: 10 }}>Andere Übungen</H>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -side, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: side }}>
        <Chip label="Alle" selected={cat === 'alle'} onPress={() => setCat('alle')} />
        {cats.map((c) => (
          <Chip key={c.id} label={`${c.emoji} ${c.label}`} selected={cat === c.id} onPress={() => setCat(c.id)} />
        ))}
      </ScrollView>

      <Grid>
      {list.map((e) => {
        const best = bestLevel(state.logs, e.id);
        const reached = best ? ORDER.indexOf(best) : -1;
        const next = ORDER[Math.min(reached + 1, 2)];
        const nextLocked = !premium && next !== 'bronze';
        const sub =
          reached === 2
            ? 'Gold geschafft'
            : e.measure === 'check'
              ? `${e.minutes} Min. · ${e.equipment}`
              : `${e.minutes} Min. · ${nextLocked ? 'Bronze geschafft' : `Ziel: ${String(targetFor(e, next, group)).replace('.', ',')} ${e.unit}`}`;
        return (
          <Pressable
            key={e.id}
            accessibilityRole="button"
            accessibilityLabel={`${e.title}, ${sub}`}
            onPress={() => router.push({ pathname: '/uebung/[id]', params: { id: e.id } })}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 14,
              minHeight: 76,
              flexGrow: 1,
              padding: 14,
              borderRadius: 20,
              backgroundColor: theme.backgroundElement,
              opacity: pressed ? 0.85 : 1,
            })}>
            <View aria-hidden style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: theme.backgroundSelected, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontSize: 22 }}>{CATEGORIES.find((c) => c.id === e.category)?.emoji}</Text>
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <T weight="700">{e.title}</T>
              <T size={13} color="textSecondary" numberOfLines={1}>
                {sub}
              </T>
            </View>
            {reached >= 0 && (
              <Text aria-hidden style={{ fontSize: 24 }}>
                {['🥉', '🥈', '🥇'][reached]}
              </Text>
            )}
          </Pressable>
        );
      })}
      </Grid>
    </Screen>
  );
}
