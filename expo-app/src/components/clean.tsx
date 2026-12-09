import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icons';
import { Card, T } from '@/components/ui';
import { Font, MaxContentWidth } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabase';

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
      <Text style={{ fontFamily: Font.black, fontSize: size * 0.34, color: theme.navy }}>{initials(name)}</Text>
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
    <View style={{ borderRadius: 24, backgroundColor: theme.navy, overflow: 'hidden', padding: 20, gap: 14, minHeight: 200 }}>
      {/* Mint-Keil rechts */}
      <View
        aria-hidden
        style={{ position: 'absolute', top: -40, bottom: -40, right: -120, width: 220, backgroundColor: theme.royal, transform: [{ skewX: '-18deg' }] }}
      />
      <Text style={{ fontFamily: Font.bold, fontSize: 13, letterSpacing: 1.4, color: theme.onNavySoft, textTransform: 'uppercase' }}>{kicker}</Text>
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
            <Text style={{ fontFamily: Font.black, fontSize: 16, color: theme.navy }}>{action.label}</Text>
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
          <Text style={{ fontFamily: Font.black, fontSize: 13, color: '#FFFFFF' }}>{badge}</Text>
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

/** Dunkelblauer Kopfbereich über die ganze Breite mit feinen Royalblau-Streifen */
export function NavyHeader({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ width: '100%', backgroundColor: theme.navy, overflow: 'hidden', paddingTop: insets.top + 40, paddingBottom: 24 }}>
      {[0, 1, 2, 3].map((i) => (
        <View
          key={i}
          aria-hidden
          style={{ position: 'absolute', top: -60, bottom: -60, left: `${8 + i * 26}%`, width: 70, backgroundColor: theme.royal, opacity: 0.16, transform: [{ skewX: '-28deg' }] }}
        />
      ))}
      <View style={{ width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: 20, gap: 14 }}>{children}</View>
    </View>
  );
}

/** Umrandete Pille für dunkle Flächen (z. B. Verein, Position) */
export function NavyPill({ text }: { text: string }) {
  return (
    <View style={{ borderRadius: 999, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.45)', paddingHorizontal: 14, paddingVertical: 6 }}>
      <Text style={{ color: '#FFFFFF', fontFamily: Font.black, fontSize: 13, letterSpacing: 1, textTransform: 'uppercase' }}>{text}</Text>
    </View>
  );
}

/** Reiter mit Unterstrich (Profil · Spiele · Tabelle · Statistik) */
export function Tabs<K extends string>({ tabs, value, onChange }: { tabs: { id: K; label: string }[]; value: K; onChange: (k: K) => void }) {
  const theme = useTheme();
  return (
    <View role="tablist" style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: theme.border }}>
      {tabs.map((t) => {
        const on = t.id === value;
        return (
          <Pressable
            key={t.id}
            role="tab"
            aria-selected={on}
            accessibilityLabel={t.label}
            onPress={() => onChange(t.id)}
            style={{ flex: 1, alignItems: 'center', paddingTop: 12, paddingBottom: 10, minHeight: 48 }}>
            <Text numberOfLines={1} style={{ fontFamily: on ? Font.black : Font.semibold, fontSize: 15, color: on ? theme.text : theme.textSecondary }}>
              {t.label}
            </Text>
            <View style={{ marginTop: 8, height: 3, width: on ? '70%' : 0, borderRadius: 2, backgroundColor: theme.text }} />
          </Pressable>
        );
      })}
    </View>
  );
}

interface SchedMatch {
  match_id: string;
  kickoff: string;
  opponent: string;
  is_home: boolean;
  competition: string | null;
  goals_for: number | null;
  goals_against: number | null;
}

/** Spiele eines Teams nach Monat gruppiert: Wettbewerb · Datum, beide Teams mit Toren */
export function TeamMatches({ teamId, own }: { teamId: string; own: string }) {
  const theme = useTheme();
  const [list, setList] = useState<SchedMatch[] | null>(null);
  useEffect(() => {
    supabase.rpc('team_schedule', { p_team: teamId }).then(({ data }) => setList((data as SchedMatch[]) ?? []));
  }, [teamId]);
  if (!list) return null;
  if (!list.length)
    return (
      <Card>
        <T color="textSecondary">Noch keine Spiele eingetragen.</T>
      </Card>
    );
  const sorted = [...list].sort((a, b) => +new Date(b.kickoff) - +new Date(a.kickoff));
  const months: { key: string; items: SchedMatch[] }[] = [];
  for (const m of sorted) {
    const key = new Date(m.kickoff).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
    const g = months.find((x) => x.key === key);
    if (g) g.items.push(m);
    else months.push({ key, items: [m] });
  }
  const Side = ({ name, goals, win }: { name: string; goals: number | null; win: boolean }) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <T weight={win ? '800' : '500'} size={16} style={{ flex: 1 }} numberOfLines={1}>
        {name}
      </T>
      <T weight={win ? '800' : '500'} size={16}>
        {goals ?? '–'}
      </T>
    </View>
  );
  return (
    <View style={{ gap: 14 }}>
      {months.map((g) => (
        <View key={g.key} style={{ gap: 8 }}>
          <T weight="700" size={16} color="textSecondary" style={{ paddingHorizontal: 4 }}>
            {g.key}
          </T>
          <ListCard>
            {g.items.map((m, i) => {
              const home = m.is_home ? { n: own, g: m.goals_for } : { n: m.opponent, g: m.goals_against };
              const away = m.is_home ? { n: m.opponent, g: m.goals_against } : { n: own, g: m.goals_for };
              const played = m.goals_for !== null;
              return (
                <View key={m.match_id} style={{ padding: 16, gap: 6, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: theme.border }}>
                  <T size={13} color="textSecondary">
                    {[m.competition, new Date(m.kickoff).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }), played ? null : new Date(m.kickoff).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr']
                      .filter(Boolean)
                      .join(' · ')}
                  </T>
                  <Side name={home.n} goals={home.g} win={played && (home.g ?? 0) > (away.g ?? 0)} />
                  <Side name={away.n} goals={away.g} win={played && (away.g ?? 0) > (home.g ?? 0)} />
                </View>
              );
            })}
          </ListCard>
        </View>
      ))}
    </View>
  );
}
