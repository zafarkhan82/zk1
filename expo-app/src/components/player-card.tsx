import { useId } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import Svg, { Circle, Defs, LinearGradient, Path, Polygon, Rect, Stop } from 'react-native-svg';

import { Avatar } from '@/components/avatar';
import { Font } from '@/constants/theme';
import { CATEGORIES } from '@/data/exercises';
import { useTheme } from '@/hooks/use-theme';
import { nextTier, playerLink, shownTier, tierFor, TIERS, type Tier } from '@/lib/rating';
import type { Category } from '@/lib/types';

export const ATTR_SHORT: Record<Category, string> = {
  ballkontrolle: 'BAL',
  dribbling: 'DRI',
  passen: 'PAS',
  schiessen: 'SCH',
  koordination: 'KOO',
  athletik: 'ATH',
  kopf: 'KOP',
  torwart: 'TOR',
};
const POS_SHORT: Record<string, string> = { Tor: 'TW', Abwehr: 'AB', Mittelfeld: 'MF', Sturm: 'ST', 'Noch offen': '—' };

export interface CardData {
  nickname: string;
  position: string | null;
  club: string | null;
  team: string | null;
  jersey: number | null;
  overall: number;
  tier?: Tier;
  attributes: Partial<Record<Category, number>>;
  go4proId: string;
  ageGroup?: string | null;
  /** freischaltbares Kartendesign */
  cardStyle?: CardStyle;
  /** Profilbild */
  avatar?: string | null;
}

export type CardStyle = 'classic' | 'neon' | 'retro' | 'flamme' | 'galaxie';

/** Überlagerung je Kartendesign (über dem Stufen-Hintergrund) */
function CardStyleOverlay({ style }: { style?: CardStyle }) {
  const id = useId().replace(/:/g, '');
  if (!style || style === 'classic') return null;
  return (
    <Svg style={StyleSheet.absoluteFill} viewBox="0 0 100 140" preserveAspectRatio="none" pointerEvents="none">
      <Defs>
        <LinearGradient id={`f${id}`} x1="0" y1="1" x2="0" y2="0">
          <Stop offset="0" stopColor="#FF4D00" stopOpacity="0.35" />
          <Stop offset="0.5" stopColor="#FFB000" stopOpacity="0.12" />
          <Stop offset="1" stopColor="#FFB000" stopOpacity="0" />
        </LinearGradient>
      </Defs>
      {style === 'neon' && (
        <>
          <Rect x="2" y="2" width="96" height="136" rx="8" fill="none" stroke="#19E3FF" strokeWidth="1.6" strokeOpacity="0.9" />
          <Rect x="4" y="4" width="92" height="132" rx="7" fill="none" stroke="#FF3DF2" strokeWidth="0.8" strokeOpacity="0.7" />
        </>
      )}
      {style === 'retro' &&
        [0, 1, 2, 3, 4, 5].map((i) => <Rect key={i} x={-20 + i * 26} y="-10" width="10" height="170" fill="#2350D8" fillOpacity="0.05" transform="rotate(25 50 70)" />)}
      {style === 'flamme' && <Path d="M0 140 L0 95 Q8 80 14 92 Q20 70 28 88 Q34 62 44 86 Q50 66 58 88 Q66 70 72 90 Q80 74 86 92 Q94 80 100 96 L100 140 Z" fill={`url(#f${id})`} />}
      {style === 'galaxie' &&
        Array.from({ length: 28 }, (_, i) => (
          <Circle key={i} cx={(i * 37) % 100} cy={(i * 53) % 140} r={i % 5 === 0 ? 0.9 : 0.45} fill="#1A5FB4" fillOpacity={i % 3 === 0 ? 0.35 : 0.2} />
        ))}
    </Svg>
  );
}

interface TierStyle {
  /** helle Tönung von oben links (Glanz der Stufe) */
  stops: [string, string, string];
  /** Rahmenfarbe der Karte */
  edge: string;
  text: string;
  sub: string;
  line: string;
  /** Füllfarbe für Abzeichen/Chips */
  chip: string;
  chipText: string;
  /** gut lesbare Schriftfarbe der Stufe auf hellem Grund */
  ink: string;
  shine: number;
}

const INK = { text: '#121A2E', sub: '#5B6478', line: 'rgba(18,26,46,0.12)' };

/** Farbwelt der sechs Kartenstufen – helle Karte, farbiger Rahmen */
export const TIER_STYLE: Record<Tier, TierStyle> = {
  weiss: { stops: ['#F1F3F5', '#FFFFFF', '#FFFFFF'], edge: '#C9CFD6', ...INK, chip: '#E3E6EA', chipText: '#2B333C', ink: '#56616C', shine: 0.5 },
  bronze: { stops: ['#F6E1CC', '#FFFFFF', '#FFFFFF'], edge: '#C77A3D', ...INK, chip: '#E9C9A9', chipText: '#4A2A10', ink: '#8F4F1E', shine: 0.5 },
  silber: { stops: ['#E9EDF2', '#FFFFFF', '#FFFFFF'], edge: '#9AA5B1', ...INK, chip: '#DDE2E8', chipText: '#2B333C', ink: '#56616C', shine: 0.5 },
  gold: { stops: ['#FBEFC8', '#FFFFFF', '#FFFFFF'], edge: '#D9A92E', ...INK, chip: '#E5BB4A', chipText: '#2A1F00', ink: '#8A6410', shine: 0.5 },
  platin: { stops: ['#E2E6EA', '#FFFFFF', '#FFFFFF'], edge: '#5E6A75', ...INK, chip: '#3A434C', chipText: '#FFFFFF', ink: '#3A434C', shine: 0.5 },
  diamant: { stops: ['#D8EDFF', '#FFFFFF', '#FFFFFF'], edge: '#2D8CFF', ...INK, chip: '#2D8CFF', chipText: '#FFFFFF', ink: '#1A5FB4', shine: 0.5 },
};

/** Hintergrund der Karte: weiß mit Glanz der Stufe, Rahmen und abgeschrägter Ecke oben rechts */
function CardBackground({ tier, chamfer = true }: { tier: Tier; chamfer?: boolean }) {
  const id = useId().replace(/:/g, '');
  const t = TIER_STYLE[tier];
  const shape = chamfer ? '1,1 86,1 99,10 99,139 1,139' : '1,1 99,1 99,139 1,139';
  return (
    <Svg style={StyleSheet.absoluteFill} viewBox="0 0 100 140" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={t.stops[0]} />
          <Stop offset="0.45" stopColor={t.stops[1]} />
          <Stop offset="1" stopColor={t.stops[2]} />
        </LinearGradient>
      </Defs>
      <Polygon points={shape} fill={`url(#g${id})`} stroke={t.edge} strokeWidth={1.4} vectorEffect="non-scaling-stroke" />
      <Polygon points={chamfer ? '3.5,3 85,3 96.5,11 96.5,137 3.5,137' : '3.5,3 96.5,3 96.5,137 3.5,137'} fill="none" stroke={t.edge} strokeOpacity={0.35} strokeWidth={0.8} vectorEffect="non-scaling-stroke" />
    </Svg>
  );
}

/** Spielerkarte – helle Sammelkarte, Rahmen in der Farbe der Stufe */
export function PlayerCard({
  data,
  showQr = false,
  compact = false,
  trend,
}: {
  data: CardData;
  showQr?: boolean;
  compact?: boolean;
  /** Veränderung der Gesamtwertung in den letzten 7 Tagen */
  trend?: number | null;
}) {
  const tier = shownTier(data.overall, data.tier);
  const t = TIER_STYLE[tier.id];
  const isGk = data.position === 'Tor';
  const attrs = (isGk ? [...CATEGORIES.filter((c) => c.id === 'torwart'), ...CATEGORIES.filter((c) => c.id !== 'torwart' && c.id !== 'kopf')] : CATEGORIES.filter((c) => c.id !== 'torwart')).slice(0, 6);
  const rows = [attrs.slice(0, 3), attrs.slice(3, 6)];
  const big = compact ? 60 : 76;

  return (
    <View role="img"
      accessibilityLabel={`Spielerkarte ${data.nickname}, ${tier.label}, Gesamtwertung ${data.overall}`}
      style={{ padding: compact ? 18 : 24, gap: 14, overflow: 'hidden', shadowColor: '#10231A', shadowOpacity: 0.08, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } }}>
      <CardBackground tier={tier.id} />
      <CardStyleOverlay style={data.cardStyle} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View>
          <Text style={{ fontFamily: Font.display, fontSize: big, lineHeight: big, color: t.text }}>{data.overall}</Text>
          <Text style={{ fontFamily: Font.label, fontSize: 13, letterSpacing: 2, color: t.sub }}>DEIN WERT</Text>
          {trend != null && trend > 0 && (
            <Text style={{ fontFamily: Font.bold, fontSize: 13, color: '#1E47C2', marginTop: 4 }}>▲ +{trend} diese Woche</Text>
          )}
        </View>
        <View style={{ alignItems: 'flex-end', gap: 6, flexShrink: 1, paddingRight: 6 }}>
          {!!data.position && data.position !== 'Noch offen' && <Text style={{ fontFamily: Font.bold, fontSize: 15, color: t.text }}>{data.position}</Text>}
          <View style={{ borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4, backgroundColor: t.chip }}>
            <Text style={{ fontFamily: Font.label, fontSize: 12, letterSpacing: 1.5, color: t.chipText }}>{tier.label.toUpperCase()}</Text>
          </View>
        </View>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Avatar uri={data.avatar} name={data.nickname} size={compact ? 52 : 64} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: Font.display, fontSize: compact ? 30 : 38, lineHeight: compact ? 32 : 40, color: t.text, textTransform: 'uppercase' }}>
            {data.nickname}
          </Text>
          {(!!data.club || data.jersey != null) && (
            <Text numberOfLines={2} style={{ fontFamily: Font.medium, fontSize: 13, color: t.sub }}>
              {[data.club, data.team, data.jersey != null ? `#${data.jersey}` : null].filter(Boolean).join(' · ')}
            </Text>
          )}
        </View>
      </View>
      <View style={{ height: 1, backgroundColor: t.line }} />

      <View style={{ flexDirection: 'row', gap: 18 }}>
        {rows.map((col, ci) => (
          <View key={ci} style={{ flex: 1, gap: 8 }}>
            {col.map((c) => (
              <View role="img" key={c.id} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }} accessibilityLabel={`${c.label} ${data.attributes[c.id] ?? 35}`}>
                <Text numberOfLines={1} style={{ fontFamily: Font.semibold, fontSize: 14, color: t.sub, flexShrink: 1 }}>{c.label}</Text>
                <Text style={{ fontFamily: Font.display, fontSize: 26, lineHeight: 28, color: t.text }}>{data.attributes[c.id] ?? 35}</Text>
              </View>
            ))}
          </View>
        ))}
      </View>

      {showQr && (
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <Text selectable style={{ fontFamily: Font.label, fontSize: 15, letterSpacing: 2, color: t.sub }} accessibilityLabel={`Go4Pro-ID ${data.go4proId}`}>
          ▦ {data.go4proId}
        </Text>
        {showQr && (
          <View role="img" style={{ padding: 8, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: t.line }} accessibilityLabel="QR-Code zur Spielerkarte">
            <QRCode value={playerLink(data.go4proId)} size={compact ? 72 : 96} backgroundColor="#FFFFFF" color="#10231A" />
          </View>
        )}
      </View>
      )}
    </View>
  );
}

/** Kleine Hochkant-Karte für die Startseite */
export function MiniCard({ data, onPress, width = 132 }: { data: CardData; onPress?: () => void; width?: number }) {
  const tier = shownTier(data.overall, data.tier);
  const t = TIER_STYLE[tier.id];
  const isGk = data.position === 'Tor';
  const attrs = (isGk ? [...CATEGORIES.filter((c) => c.id === 'torwart'), ...CATEGORIES.filter((c) => c.id !== 'torwart' && c.id !== 'kopf')] : CATEGORIES.filter((c) => c.id !== 'torwart')).slice(0, 6);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Deine Karte: ${tier.label}, Gesamtwertung ${data.overall}. Öffnen`}
      onPress={onPress}
      style={({ pressed }) => ({
        width,
        aspectRatio: 0.72,
        overflow: 'hidden',
        padding: 12,
        justifyContent: 'space-between',
        opacity: pressed ? 0.9 : 1,
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}>
      <CardBackground tier={tier.id} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View>
          <Text style={{ fontFamily: Font.display, fontSize: 44, lineHeight: 44, color: t.text }}>{data.overall}</Text>
          <Text style={{ fontFamily: Font.label, fontSize: 12, letterSpacing: 1.5, color: t.text }}>{POS_SHORT[data.position ?? ''] ?? '—'}</Text>
        </View>
        {data.jersey != null && <Text style={{ fontFamily: Font.number, fontSize: 18, color: t.text }}>#{data.jersey}</Text>}
      </View>
      <View style={{ gap: 4 }}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: Font.display, fontSize: 20, color: t.text, textTransform: 'uppercase' }}>
          {data.nickname}
        </Text>
        <View style={{ height: 1, backgroundColor: t.line }} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {attrs.map((c) => (
            <Text key={c.id} style={{ width: '50%', fontFamily: Font.number, fontSize: 12, color: t.text }}>
              {data.attributes[c.id] ?? 35} <Text style={{ fontFamily: Font.label, fontSize: 9, color: t.sub }}>{ATTR_SHORT[c.id]}</Text>
            </Text>
          ))}
        </View>
        <Text style={{ fontFamily: Font.label, fontSize: 9, letterSpacing: 1.5, color: t.ink }}>{tier.label.toUpperCase()}</Text>
      </View>
    </Pressable>
  );
}

/** Alle sechs Stufen mit festen Grenzen; die eigene ist hervorgehoben */
export function TierLadder({ overall, best }: { overall: number; best?: Tier | null }) {
  const theme = useTheme();
  const current = shownTier(overall, best);
  const next = nextTier(overall, best);
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {TIERS.map((tr) => {
          const st = TIER_STYLE[tr.id];
          const active = tr.id === current.id;
          const reached = TIERS.indexOf(tr) <= TIERS.indexOf(current);
          return (
            <View role="img" key={tr.id} style={{ flex: 1, alignItems: 'center', gap: 4 }} accessibilityLabel={`${tr.label} ${tr.min} bis ${tr.max}${active ? ', deine Stufe' : ''}`}>
              <View
                style={{
                  width: '100%',
                  height: active ? 34 : 24,
                  borderRadius: 8,
                  overflow: 'hidden',
                  borderWidth: active ? 2 : 1,
                  borderColor: active ? theme.primary : st.edge,
                  opacity: reached ? 1 : 0.35,
                }}>
                <CardBackground tier={tr.id} chamfer={false} />
              </View>
              <Text numberOfLines={1} style={{ fontFamily: active ? Font.black : Font.semibold, fontSize: 10, color: active ? theme.text : theme.textSecondary }}>
                {tr.label}
              </Text>
              <Text style={{ fontFamily: Font.medium, fontSize: 9, color: theme.textSecondary }}>
                {tr.min}–{tr.max}
              </Text>
            </View>
          );
        })}
      </View>
      <Text style={{ fontFamily: Font.medium, fontSize: 13, color: theme.textSecondary }}>
        {next ? (
          <>
            Du bist <Text style={{ fontFamily: Font.black, color: theme.text }}>{current.label}</Text>. Noch{' '}
            <Text style={{ fontFamily: Font.black, color: theme.primary }}>{next.missing}</Text> {next.missing === 1 ? 'Punkt' : 'Punkte'} bis{' '}
            {next.tier.label}.
          </>
        ) : (
          <>
            <Text style={{ fontFamily: Font.black, color: theme.text }}>Diamond-Blue</Text> – die höchste Stufe!
          </>
        )}
      </Text>
    </View>
  );
}

/** Farben einer Stufe für kleine Elemente (Chips, Zahlen im Kader) */
export function useTierColors(tier: Tier) {
  const t = TIER_STYLE[tier] ?? TIER_STYLE.weiss;
  return { edge: t.edge, text: t.ink, on: t.chipText, from: t.chip };
}
