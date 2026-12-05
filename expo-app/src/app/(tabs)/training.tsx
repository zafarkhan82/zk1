import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Icon } from '@/components/icons';
import { Card, Chip, Grid, H, Label, Progress, Row, Screen, StripeHeader, T, useLevelColors } from '@/components/ui';
import { Font } from '@/constants/theme';
import { CATEGORIES, exercisesFor, targetFor } from '@/data/exercises';
import { useLayout } from '@/hooks/use-layout';
import { useTheme } from '@/hooks/use-theme';
import { AGE_GROUP_LABEL } from '@/lib/age';
import { bestLevel } from '@/lib/game';
import { bestValue, todayMission } from '@/lib/mission';
import { usePlayerRating } from '@/lib/rating';
import { useStore } from '@/lib/store';
import type { Category, Level } from '@/lib/types';

const ORDER: Level[] = ['bronze', 'silber', 'gold'];

export default function Training() {
  const { state, group, premium } = useStore();
  const theme = useTheme();
  const { side } = useLayout();
  const levelColors = useLevelColors();
  const [cat, setCat] = useState<Category | 'alle'>('alle');
  const all = exercisesFor(group);
  const list = all.filter((e) => cat === 'alle' || e.category === cat);
  const isGk = state.profile?.position === 'Tor';
  const rating = usePlayerRating(state.profile?.id, state.logs.length);
  const { mission } = todayMission(state, group, premium);
  const missionCat = CATEGORIES.find((c) => c.id === mission.category);
  const best = bestValue(state.logs, mission);
  const goldTarget = targetFor(mission, 'gold', group);
  const toGold = best == null ? null : mission.lowerIsBetter ? Math.max(0, best - goldTarget) : Math.max(0, goldTarget - best);
  const ways = CATEGORIES.filter((c) => (isGk ? c.id !== 'kopf' : c.id !== 'torwart'));
  const fmt = (n: number) => String(n).replace('.', ',');
  // Torwart immer anbieten (auch Ersatztorhüter*innen) – für Torhüter*innen an erster Stelle
  const cats = [...CATEGORIES].sort((a, b) => (isGk ? Number(b.id === 'torwart') - Number(a.id === 'torwart') : 0)).filter((c) => all.some((e) => e.category === c.id));

  return (
    <Screen
      wide
      header={
        <StripeHeader height={120}>
          <Row style={{ justifyContent: 'space-between' }}>
            <H size={48}>Training</H>
            <View style={{ paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999, backgroundColor: theme.backgroundElement }}>
              <Text style={{ fontFamily: Font.label, fontSize: 13, letterSpacing: 1.5, color: theme.text }}>{AGE_GROUP_LABEL[group].toUpperCase()}</Text>
            </View>
          </Row>
        </StripeHeader>
      }>
      {/* ───────── Heute: eine Übung, ein Ziel ───────── */}
      <Card style={{ gap: 12, padding: 20 }}>
        <View style={{ alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: theme.primarySoft }}>
          <Text style={{ fontFamily: Font.label, fontSize: 12, letterSpacing: 1.5, color: theme.primary }}>HEUTE · {(missionCat?.label ?? '').toUpperCase()}</Text>
        </View>
        <H size={36}>{mission.title}</H>
        <Row style={{ gap: 14, flexWrap: 'wrap' }}>
          <Row style={{ gap: 4 }}>
            <Icon.Timer size={15} color={theme.textSecondary} />
            <T size={13} color="textSecondary">{mission.minutes} Min</T>
          </Row>
          <Row style={{ gap: 4 }}>
            <Icon.Ball size={15} color={theme.textSecondary} />
            <T size={13} color="textSecondary" numberOfLines={1}>{mission.equipment}</T>
          </Row>
          <Row style={{ gap: 4 }}>
            <Icon.User size={15} color={theme.textSecondary} />
            <T size={13} color="textSecondary">{AGE_GROUP_LABEL[group]}</T>
          </Row>
        </Row>
        {mission.measure !== 'check' && (
          <>
            <Row style={{ gap: 8 }}>
              {ORDER.map((l) => {
                const lc = levelColors[l];
                const reached = best != null && (mission.lowerIsBetter ? best <= targetFor(mission, l, group) : best >= targetFor(mission, l, group));
                return (
                  <View role="img" key={l} style={{ flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 14, backgroundColor: l === 'gold' ? '#FBF0CF' : l === 'silber' ? '#EEF0F2' : '#F6E6D7', borderWidth: 1.5, borderColor: reached ? lc.text : 'transparent' }} accessibilityLabel={`${l} Ziel ${fmt(targetFor(mission, l, group))}${reached ? ', geschafft' : ''}`}>
                    <Row style={{ gap: 5 }}>
                      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: lc.text }} />
                      <Text style={{ fontFamily: Font.display, fontSize: 22, color: theme.text }}>{fmt(targetFor(mission, l, group))}</Text>
                    </Row>
                    <Text style={{ fontFamily: Font.label, fontSize: 11, letterSpacing: 1.5, color: lc.text }}>{reached ? '✓ ' : ''}{l.toUpperCase()}</Text>
                  </View>
                );
              })}
            </Row>
            <T size={12} color="textSecondary">{mission.unit}</T>
            <Row style={{ justifyContent: 'space-between' }}>
              <T size={14} weight="700">Dein Bestwert: {best == null ? '–' : fmt(best)}</T>
              <T size={13} color="textSecondary">{best == null ? 'Probier es heute!' : toGold === 0 ? 'Gold geschafft!' : `noch ${fmt(toGold!)} bis Gold`}</T>
            </Row>
            <Progress value={best == null ? 0 : mission.lowerIsBetter ? Math.min(1, goldTarget / best) : Math.min(1, best / goldTarget)} height={8} />
          </>
        )}
      </Card>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Übung starten: ${mission.title}`}
        onPress={() => router.push({ pathname: '/uebung/[id]', params: { id: mission.id } })}
        style={({ pressed }) => ({ minHeight: 58, borderRadius: 18, backgroundColor: theme.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, opacity: pressed ? 0.88 : 1 })}>
        <Icon.Play size={18} color={theme.primaryText} />
        <Text style={{ color: theme.primaryText, fontFamily: Font.black, fontSize: 18 }}>Übung starten</Text>
      </Pressable>
      <T size={12} color="textSecondary" style={{ textAlign: 'center' }}>
        Ohne Serie und ohne Strafe – pausiere, wann du willst.
      </T>

      {/* ───────── Die Wege ───────── */}
      <Label style={{ marginTop: 6 }}>Deine Wege</Label>
      <Card style={{ padding: 0, gap: 0 }}>
        {ways.map((c, i) => (
          <Pressable
            key={c.id}
            accessibilityRole="button"
            accessibilityLabel={`${c.label}${rating ? `, Wert ${rating.attributes[c.id] ?? 35}` : ''}. Übungen zeigen`}
            onPress={() => setCat(c.id)}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingHorizontal: 16, borderTopWidth: i ? 1 : 0, borderTopColor: theme.border, backgroundColor: pressed || cat === c.id ? theme.primarySoft : 'transparent' })}>
            <Text style={{ fontSize: 18, width: 26, textAlign: 'center' }}>{c.emoji}</Text>
            <T weight="600" style={{ flex: 1 }}>{c.label}</T>
            {c.id === mission.category && (
              <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: theme.primarySoft }}>
                <Text style={{ fontFamily: Font.label, fontSize: 11, letterSpacing: 1.5, color: theme.primary }}>HEUTE</Text>
              </View>
            )}
            {rating && <Text style={{ fontFamily: Font.display, fontSize: 20, color: theme.text, minWidth: 28, textAlign: 'right' }}>{rating.attributes[c.id] ?? 35}</Text>}
            <Icon.Chevron size={18} color={theme.textSecondary} />
          </Pressable>
        ))}
      </Card>

      <Label style={{ marginTop: 6 }}>Alle Übungen · {all.length}</Label>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -side, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: side }}>
        <Chip label="Alle" selected={cat === 'alle'} onPress={() => setCat('alle')} />
        {cats.map((c) => (
          <Chip key={c.id} label={c.label} selected={cat === c.id} onPress={() => setCat(c.id)} />
        ))}
      </ScrollView>

      <Grid>
      {list.map((e, i) => {
        const best = bestLevel(state.logs, e.id);
        const reached = best ? ORDER.indexOf(best) : -1;
        const next = ORDER[Math.min(reached + 1, 2)];
        const nextLocked = !premium && next !== 'bronze';
        const sub =
          reached === 2
            ? 'Gold geschafft'
            : e.measure === 'check'
              ? `${e.minutes} Min. · ${e.equipment}`
              : `${nextLocked ? 'Bronze geschafft · Silber mit Premium' : `Nächstes Ziel: ${String(targetFor(e, next, group)).replace('.', ',')} ${e.unit}`}`;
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
            <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: theme.backgroundSelected, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: theme.primary, fontFamily: Font.number, fontSize: 19 }}>{String(i + 1).padStart(2, '0')}</Text>
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <T weight="700">{e.title}</T>
              <T size={13} color="textSecondary" numberOfLines={1}>
                {sub}
              </T>
            </View>
            <View style={{ flexDirection: 'row', gap: 5 }} accessibilityElementsHidden>
              {ORDER.map((l, idx) => (
                <View key={l} style={{ width: 14, height: 14, borderRadius: 999, backgroundColor: idx <= reached ? levelColors[l].bg : theme.backgroundSelected }} />
              ))}
            </View>
          </Pressable>
        );
      })}
      </Grid>
    </Screen>
  );
}
