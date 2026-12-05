import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/icons';
import { PlayerCard, type CardData } from '@/components/player-card';
import { Progress, Row, T } from '@/components/ui';
import { Font } from '@/constants/theme';
import { CATEGORIES } from '@/data/exercises';
import { useTheme } from '@/hooks/use-theme';
import { nextTier, shownTier, type Rating } from '@/lib/rating';

const DAYS = ['SONNTAG', 'MONTAG', 'DIENSTAG', 'MITTWOCH', 'DONNERSTAG', 'FREITAG', 'SAMSTAG'];

/** Wortmarke GO4PRO und Tageszeile (montags: neue Folie) */
export function HomeTopBar({ right }: { right?: React.ReactNode }) {
  const theme = useTheme();
  const d = new Date();
  const day = DAYS[d.getDay()];
  const sub = d.getDay() === 1 ? 'NEUE FOLIE' : `${d.getDate()}.${d.getMonth() + 1}.`;
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Text accessibilityRole="header" style={{ fontFamily: Font.display, fontSize: 26, letterSpacing: 1, color: theme.text }}>
        GO<Text style={{ color: theme.primary }}>4</Text>PRO
      </Text>
      <Row style={{ gap: 12 }}>
        <Text style={{ fontFamily: Font.label, fontSize: 13, letterSpacing: 2, color: theme.textSecondary }}>
          {day} · {sub}
        </Text>
        {right}
      </Row>
    </Row>
  );
}

/** Startseite nach dem hellen Design: große Karte, Weg zur nächsten Stufe, „Heute trainieren“ */
export function HomeHero({
  card,
  rating,
  mission,
}: {
  card: CardData | null;
  rating: Rating | null;
  mission: { id: string; title: string; category: string; target: string };
}) {
  const theme = useTheme();
  const cat = CATEGORIES.find((c) => c.id === mission.category)?.label ?? 'deine Werte';
  const trend = rating?.overallWeekAgo != null ? rating.overall - rating.overallWeekAgo : null;
  const tier = rating ? shownTier(rating.overall, rating.bestTier) : null;
  const nt = rating ? nextTier(rating.overall, rating.bestTier) : null;

  return (
    <View style={{ gap: 18 }}>
      {card && rating ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Deine Karte öffnen" onPress={() => router.push('/karte')} style={({ pressed }) => ({ opacity: pressed ? 0.92 : 1 })}>
          <PlayerCard data={{ ...card, tier: rating.bestTier ?? undefined }} trend={trend} />
        </Pressable>
      ) : (
        <View role="img" style={{ height: 380, borderRadius: 8, backgroundColor: theme.backgroundSelected }} accessibilityLabel="Karte wird geladen" />
      )}

      {rating && tier && (
        <View style={{ gap: 8 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ fontFamily: Font.label, fontSize: 14, letterSpacing: 1.5, color: theme.text }}>
              {tier.label.toUpperCase()} · {rating.overall}
            </Text>
            {nt && (
              <Text style={{ fontFamily: Font.label, fontSize: 14, letterSpacing: 1.5, color: theme.textSecondary }}>
                {nt.tier.label.toUpperCase()} · {nt.tier.min}
              </Text>
            )}
          </Row>
          <Progress value={nt ? nt.progress : 1} height={8} />
          <T size={14} color="textSecondary" style={{ textAlign: 'center' }}>
            {nt ? `Noch ${nt.missing} bis ${nt.tier.label}. ` : 'Höchste Stufe erreicht! '}Deine Stufe kann nicht fallen – nur steigen.
          </T>
        </View>
      )}

      <View style={{ gap: 12, marginTop: 6 }}>
        <Row style={{ justifyContent: 'center', gap: 8 }}>
          <Icon.Ball size={18} color={theme.primary} />
          <T size={15} weight="700" style={{ flexShrink: 1 }}>
            Heute: {mission.title} · steigert {cat}
          </T>
        </Row>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Heute trainieren: ${mission.title}, ${mission.target}`}
          onPress={() => router.push({ pathname: '/uebung/[id]', params: { id: mission.id } })}
          style={({ pressed }) => ({
            minHeight: 60,
            borderRadius: 20,
            backgroundColor: theme.primary,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            opacity: pressed ? 0.88 : 1,
            shadowColor: theme.primary,
            shadowOpacity: 0.25,
            shadowRadius: 14,
            shadowOffset: { width: 0, height: 6 },
          })}>
          <Icon.Timer size={22} color={theme.primaryText} />
          <Text style={{ color: theme.primaryText, fontFamily: Font.black, fontSize: 19 }}>Heute trainieren</Text>
        </Pressable>
        <T size={12} color="textSecondary" style={{ textAlign: 'center' }}>
          {mission.target} · ohne Serien-Druck: Pausen sind erlaubt.
        </T>
      </View>
    </View>
  );
}
