import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Platform, Pressable, Text, View } from 'react-native';

import { TIER_STYLE } from '@/components/player-card';
import { Row, T } from '@/components/ui';
import { Font } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { TIERS, type Tier } from '@/lib/rating';
import { supabase } from '@/lib/supabase';

interface Badges {
  mvp: number;
  last_mvp: string | null;
  fair_week: boolean;
  streak: number;
}

/** Abzeichen: Spieler*in des Spiels, Fairste*r der Woche, Bewertungs-Serie mit Flamme */
export function BadgeRow({ playerId, refreshKey }: { playerId: string; refreshKey?: unknown }) {
  const theme = useTheme();
  const [b, setB] = useState<Badges | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const flame = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    supabase.rpc('player_badges', { p_player: playerId }).then(({ data }) => setB((data as Badges) ?? null));
  }, [playerId, refreshKey]);
  useEffect(() => {
    if (!b || b.streak < 2) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(flame, { toValue: 1.18, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(flame, { toValue: 1, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [b, flame]);
  if (!b || (!b.mvp && !b.fair_week && b.streak < 2)) return null;
  const Chip = ({ children, tone, text }: { children: React.ReactNode; tone: string; text: string }) => (
    <Pressable
      accessibilityRole="button"
      onPress={() => setInfo(info === text ? null : text)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, minHeight: 36, borderRadius: 999, backgroundColor: tone + '22', borderWidth: 1, borderColor: tone }}>
      {children}
    </Pressable>
  );
  return (
    <View style={{ gap: 6 }}>
    <Row style={{ gap: 6, flexWrap: 'wrap' }}>
      {b.streak >= 2 && (
        <Chip tone="#FF8A3D" text={`🔥 Du hast ${b.streak}-mal hintereinander nach Training oder Spiel bewertet. Bewerte beim nächsten Mal wieder, dann wächst deine Flamme!`}>
          <Animated.Text style={{ fontSize: 16, transform: [{ scale: flame }] }}>🔥</Animated.Text>
          <Text style={{ color: theme.text, fontFamily: Font.black, fontSize: 12 }}>{b.streak}× in Folge bewertet</Text>
        </Chip>
      )}
      {b.mvp > 0 && (
        <Chip tone={theme.gold} text={`🏅 Dein Team hat dich ${b.mvp === 1 ? 'einmal' : `${b.mvp}-mal`} zur besten Spielerin/zum besten Spieler gewählt${b.last_mvp ? ` – zuletzt bei „${b.last_mvp}“` : ''}. 🎉`}>
          <Text style={{ fontSize: 15 }}>🏅</Text>
          <Text style={{ color: theme.text, fontFamily: Font.black, fontSize: 12 }}>Spieler*in des Spiels{b.mvp > 1 ? ` ×${b.mvp}` : ''}</Text>
        </Chip>
      )}
      {b.fair_week && (
        <Chip tone={theme.success} text="🤝 Du hattest diese Woche die besten Fair-Play-Bewertungen in deinem Team. Super fair!">
          <Text style={{ fontSize: 15 }}>🤝</Text>
          <Text style={{ color: theme.text, fontFamily: Font.black, fontSize: 12 }}>Fairste*r der Woche</Text>
        </Chip>
      )}
    </Row>
      {!!info && <T size={13}>{info}</T>}
    </View>
  );
}

const key = (id: string) => 'g4p-tier-' + id;
const read = (k: string) => {
  try {
    return Platform.OS === 'web' ? localStorage.getItem(k) : null;
  } catch {
    return null;
  }
};
const write = (k: string, v: string) => {
  try {
    if (Platform.OS === 'web') localStorage.setItem(k, v);
  } catch {
    /* egal */
  }
};

/** Aufstiegs-Animation (z. B. Silber → Gold) – einmal pro Aufstieg und Gerät */
export function TierUp({ playerId, tier, nickname }: { playerId: string; tier: Tier | null; nickname: string }) {
  const theme = useTheme();
  const [show, setShow] = useState<{ from: Tier; to: Tier } | null>(null);
  const scale = useRef(new Animated.Value(0.4)).current;
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!tier) return;
    const before = read(key(playerId)) as Tier | null;
    const idx = (t: Tier) => TIERS.findIndex((x) => x.id === t);
    if (before && idx(tier) > idx(before)) setShow({ from: before, to: tier });
    write(key(playerId), tier);
  }, [playerId, tier]);
  useEffect(() => {
    if (!show) return;
    scale.setValue(0.4);
    spin.setValue(0);
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, friction: 4, useNativeDriver: true }),
      Animated.timing(spin, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
  }, [show, scale, spin]);
  if (!show) return null;
  const to = TIER_STYLE[show.to];
  const fromLabel = TIERS.find((x) => x.id === show.from)?.label;
  const toLabel = TIERS.find((x) => x.id === show.to)?.label;
  return (
    <Modal transparent visible animationType="fade" onRequestClose={() => setShow(null)}>
      <Pressable accessibilityRole="button" accessibilityLabel="Schließen" onPress={() => setShow(null)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', alignItems: 'center', justifyContent: 'center', padding: 24, gap: 18 }}>
        {['✨', '🎉', '⭐', '🎊', '✨', '⭐'].map((e, i) => (
          <Animated.Text
            key={i}
            style={{ position: 'absolute', fontSize: 34, opacity: spin, transform: [{ translateX: Math.cos(i) * 140 }, { translateY: spin.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(i) * 200 - 60] }) }] }}>
            {e}
          </Animated.Text>
        ))}
        <Text style={{ color: theme.textSecondary, fontFamily: Font.label, fontSize: 16, letterSpacing: 3 }}>{fromLabel?.toUpperCase()} → {toLabel?.toUpperCase()}</Text>
        <Animated.View
          style={{ width: 220, height: 280, borderRadius: 28, backgroundColor: to.stops[1], borderWidth: 3, borderColor: to.edge, alignItems: 'center', justifyContent: 'center', gap: 6,
            transform: [{ scale }, { rotateY: spin.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '0deg'] }) }] }}>
          <Text style={{ fontSize: 56 }}>🏆</Text>
          <Text style={{ color: to.text, fontFamily: Font.display, fontSize: 40 }}>{toLabel?.toUpperCase()}</Text>
          <Text style={{ color: to.sub, fontFamily: Font.bold, fontSize: 15 }}>{nickname}</Text>
        </Animated.View>
        <Text style={{ color: '#fff', fontFamily: Font.display, fontSize: 36, textAlign: 'center' }}>AUFGESTIEGEN!</Text>
        <T color="textSecondary" style={{ textAlign: 'center' }}>
          Deine Karte ist jetzt {toLabel}. Weiter so!
        </T>
      </Pressable>
    </Modal>
  );
}
