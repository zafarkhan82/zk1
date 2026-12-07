import type { ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Icon } from '@/components/icons';
import { T } from '@/components/ui';
import { Font } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Kürzel für ein Wappen-Ersatz (z. B. „KV Mühlheim“ → „KV“) */
const initials = (s: string) =>
  s
    .replace(/[^A-Za-zÄÖÜäöüß0-9 ]/g, '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

function Crest({ name, size = 46 }: { name: string; size?: number }) {
  const theme = useTheme();
  return (
    <View
      role="img"
      accessibilityLabel={name}
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: Font.black, fontSize: size * 0.34, color: theme.primary }}>{initials(name)}</Text>
    </View>
  );
}

/**
 * Große Spiel-Karte: Petrol mit Mint-Keil, Ergebnis oder Anstoßzeit groß.
 * score = [eigene Tore, Gegner] – ohne score wird `center` (z. B. „18:00“) gezeigt.
 */
export function MatchHero({
  kicker,
  home,
  away,
  score,
  center,
  caption,
  action,
}: {
  kicker: string;
  home: string;
  away: string;
  score?: [number, number] | null;
  center?: string;
  caption: string;
  action?: { label: string; onPress: () => void };
}) {
  const theme = useTheme();
  const big = { fontFamily: Font.display, color: '#FFFFFF', fontSize: score ? 84 : 56, lineHeight: score ? 86 : 60 } as const;
  return (
    <View style={{ borderRadius: 24, backgroundColor: theme.primary, overflow: 'hidden', padding: 20, gap: 14, minHeight: 200 }}>
      {/* Mint-Keil rechts */}
      <View
        aria-hidden
        style={{ position: 'absolute', top: -40, bottom: -40, right: -120, width: 220, backgroundColor: theme.accent, transform: [{ skewX: '-18deg' }] }}
      />
      <Text style={{ fontFamily: Font.bold, fontSize: 13, letterSpacing: 1.4, color: '#8FE0BF', textTransform: 'uppercase' }}>{kicker}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Crest name={home} />
        {score ? (
          <Text style={big} accessibilityLabel={`${score[0]} zu ${score[1]}`}>
            {score[0]}
            <Text style={{ color: 'rgba(255,255,255,0.45)' }}>:</Text>
            {score[1]}
          </Text>
        ) : (
          <Text style={big}>{center}</Text>
        )}
        <Crest name={away} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <Text style={{ fontFamily: Font.bold, fontSize: 18, color: '#FFFFFF', flexShrink: 1 }}>{caption}</Text>
        {action && (
          <Pressable
            accessibilityRole="button"
            onPress={action.onPress}
            style={({ pressed }) => ({ minHeight: 48, paddingHorizontal: 20, borderRadius: 16, backgroundColor: '#FFFFFF', justifyContent: 'center', opacity: pressed ? 0.85 : 1 })}>
            <Text style={{ fontFamily: Font.black, fontSize: 16, color: theme.primary }}>{action.label}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

/** Waagrecht wischbare Schnellzugriffe mit Pfeil ↗ */
export function QuickTiles({ items }: { items: { title: string; sub?: string; onPress: () => void }[] }) {
  const theme = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 4 }} style={{ marginHorizontal: -2 }}>
      {items.map((t) => (
        <Pressable
          key={t.title}
          accessibilityRole="button"
          accessibilityLabel={t.sub ? `${t.title}: ${t.sub}` : t.title}
          onPress={t.onPress}
          style={({ pressed }) => ({ minWidth: 150, maxWidth: 210, minHeight: 92, borderRadius: 20, padding: 16, gap: 4, backgroundColor: theme.backgroundElement, opacity: pressed ? 0.85 : 1 })}>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <T weight="800" size={17} style={{ flex: 1 }}>
              {t.title}
            </T>
            <Icon.ArrowUpRight size={18} color={theme.text} />
          </View>
          {!!t.sub && (
            <T size={14} color="textSecondary">
              {t.sub}
            </T>
          )}
        </Pressable>
      ))}
    </ScrollView>
  );
}

export interface WeekTask {
  kicker: string;
  title: string;
  /** 0..1 */
  progress: number;
  onPress: () => void;
}

/** „Diese Woche“: Aufgaben mit Fortschritt, waagrecht wischbar */
export function WeekTasks({ title = 'Diese Woche', tasks }: { title?: string; tasks: WeekTask[] }) {
  const theme = useTheme();
  if (tasks.length === 0) return null;
  const done = tasks.filter((t) => t.progress >= 1).length;
  return (
    <View style={{ gap: 12 }}>
      <SectionHead title={title} right={`${done} von ${tasks.length} erledigt`} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 4 }}>
        {tasks.map((t) => (
          <Pressable
            key={t.title}
            accessibilityRole="button"
            accessibilityLabel={`${t.title}, ${t.kicker}`}
            onPress={t.onPress}
            style={({ pressed }) => ({ width: 250, minHeight: 130, borderRadius: 20, padding: 18, gap: 4, justifyContent: 'space-between', backgroundColor: theme.backgroundElement, opacity: pressed ? 0.85 : 1 })}>
            <View style={{ gap: 4 }}>
              <T size={14} color="textSecondary">
                {t.kicker}
              </T>
              <T weight="800" size={19}>
                {t.title}
              </T>
            </View>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: theme.backgroundSelected, overflow: 'hidden', marginTop: 12 }}>
              <View style={{ width: `${Math.max(0, Math.min(1, t.progress)) * 100}%`, height: '100%', borderRadius: 4, backgroundColor: theme.accent }} />
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

/** Abschnittskopf: Titel links, grauer Zusatz rechts */
export function SectionHead({ title, right, onRight }: { title: string; right?: string; onRight?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginTop: 6 }}>
      <T weight="800" size={22} style={{ letterSpacing: -0.3 }}>
        {title}
      </T>
      {!!right &&
        (onRight ? (
          <T size={15} weight="700" color="accentText" onPress={onRight}>
            {right}
          </T>
        ) : (
          <T size={15} color="textSecondary">
            {right}
          </T>
        ))}
    </View>
  );
}

/** Weiße Liste mit Trennlinien (z. B. Teams, Spiele, Kennzahlen) */
export function ListCard({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return <View style={{ borderRadius: 20, backgroundColor: theme.backgroundElement, overflow: 'hidden' }}>{children}</View>;
}

export function ListRow({
  title,
  sub,
  right,
  badge,
  onPress,
  first,
}: {
  title: string;
  sub?: string;
  right?: string;
  badge?: string;
  onPress?: () => void;
  first?: boolean;
}) {
  const theme = useTheme();
  const body = (
    <>
      <View style={{ flex: 1, gap: 2 }}>
        <T weight="700" size={17}>
          {title}
        </T>
        {!!sub && (
          <T size={14} color="textSecondary">
            {sub}
          </T>
        )}
      </View>
      {!!badge && (
        <View style={{ borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: theme.accent }}>
          <Text style={{ fontFamily: Font.black, fontSize: 13, color: theme.primary }}>{badge}</Text>
        </View>
      )}
      {!!right && (
        <T weight="800" size={17}>
          {right}
        </T>
      )}
      {onPress && <Icon.Chevron color={theme.textSecondary} />}
    </>
  );
  const style = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, minHeight: 64, paddingHorizontal: 18, paddingVertical: 12, borderTopWidth: first ? 0 : 1, borderTopColor: theme.border };
  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={sub ? `${title}, ${sub}` : title} onPress={onPress} style={({ pressed }) => [style, { opacity: pressed ? 0.8 : 1 }]}>
      {body}
    </Pressable>
  ) : (
    <View style={style}>{body}</View>
  );
}
