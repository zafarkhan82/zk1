import { router, usePathname } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icons';
import { H, Logo } from '@/components/ui';
import { Font } from '@/constants/theme';
import { SIDE_NAV_WIDTH, useLayout } from '@/hooks/use-layout';
import { useTheme } from '@/hooks/use-theme';
import { useStore, type AppMode } from '@/lib/store';

// ───────────── Rollen und ihre Menüs ─────────────
// Eine Person kann mehrere Rollen haben (Elternteil, Trainer*in, Vereins-Admin, Kreis-/Verbands-Admin, Super-Admin).
// Jede Rolle bringt ihren Bereich mit. Auf dem PC stehen alle Bereiche im Seitenmenü, auf dem Handy zeigt die Leiste
// den aktiven Bereich und „Rollen“ öffnet alle Bereiche mit allen Menüpunkten.

type IconName = 'Home' | 'Ball' | 'Shield' | 'User' | 'Whistle' | 'Star' | 'Diary';
type GroupId = 'familie' | 'trainer' | 'verwaltung';
interface NavItem {
  key: string;
  label: string;
  icon: IconName;
  go: () => void;
  match: (p: string) => boolean;
}
export interface NavGroup {
  id: GroupId;
  title: string;
  roles: string[];
  items: NavItem[];
  home: () => void;
  mode: AppMode;
}

const starts = (p: string, list: string[]) => list.some((x) => (x === '/' ? p === '/' : p.startsWith(x)));
const FAMILY_PATHS = ['/', '/training', '/team', '/profil', '/verlauf', '/tagebuch', '/karte', '/challenges', '/nachrichten', '/uebung', '/eintrag', '/spieler', '/rangliste', '/premium'];
const TRAINER_PATHS = ['/trainer', '/verein', '/begegnung', '/trainingsplan', '/kasse', '/notizen'];
const ADMIN_PATHS = ['/verwaltung', '/admin', '/werbung', '/kennzahlen'];
const UNIT_LABEL: Record<string, string> = { bundesland: 'Landes-Admin', verband: 'Verbands-Admin', kreis: 'Kreis-Admin' };

let lastGroup: GroupId | null = null;

export function useRoleGroups(): NavGroup[] {
  const { players, staff, isStaff, hasStaffRequests, appMode, isOrgAdmin, isAdmin, adminUnits } = useStore();
  return useMemo(() => {
    const groups: NavGroup[] = [];
    const year = new Date().getFullYear();
    // Minderjährige mit eigenem Zugang haben nur ihren Spielerbereich
    const isKid = players.some((p) => p.isMe && year - p.birthYear < 18);
    if (players.length > 0) {
      const kids = players.filter((p) => !p.isMe).map((p) => p.nickname);
      const me = players.find((p) => p.isMe);
      groups.push({
        id: 'familie',
        title: me && !kids.length ? 'Spieler*in' : 'Familie',
        roles: [...(me ? ['Spieler*in'] : []), ...(kids.length ? [`Elternteil von ${kids.join(', ')}`] : [])],
        mode: me && !kids.length ? 'spieler' : 'eltern',
        home: () => router.navigate('/'),
        items: [
          { key: 'heute', label: 'Heute', icon: 'Home', go: () => router.navigate('/'), match: (p) => starts(p, ['/', '/nachrichten', '/challenges']) },
          // Eltern ohne eigenes Spielerprofil: statt „Training“ die Termine des Kindes
          me
            ? { key: 'training', label: 'Training', icon: 'Ball', go: () => router.navigate('/training'), match: (p) => starts(p, ['/training', '/uebung']) }
            : { key: 'termine', label: 'Termine', icon: 'Diary', go: () => router.navigate('/termine'), match: (p) => starts(p, ['/termin']) },
          { key: 'team', label: 'Team', icon: 'Shield', go: () => router.navigate('/team'), match: (p) => starts(p, me ? ['/team', '/rangliste', '/termin'] : ['/team', '/rangliste']) },
          { key: 'ich', label: 'Ich', icon: 'User', go: () => router.navigate('/profil'), match: (p) => starts(p, ['/profil', '/verlauf', '/tagebuch', '/premium', '/karte', '/spieler']) },
        ],
      });
    }
    if (!isKid && (isStaff || hasStaffRequests || appMode === 'trainer' || (appMode === 'admin' && !isOrgAdmin))) {
      const ok = staff.filter((s) => s.membershipStatus === 'approved');
      const trainerClubs = [...new Set(ok.filter((s) => s.role === 'trainer').map((s) => s.clubName))];
      const adminClubs = [...new Set(ok.filter((s) => s.role === 'club_admin').map((s) => s.clubName))];
      const roles = [
        ...(trainerClubs.length ? [`Trainer*in · ${trainerClubs.join(', ')}`] : []),
        ...(adminClubs.length ? [`Vereins-Admin · ${adminClubs.join(', ')}`] : []),
      ];
      if (!roles.length) roles.push(hasStaffRequests ? 'Antrag läuft' : 'Trainer*in');
      groups.push({
        id: 'trainer',
        title: adminClubs.length && !trainerClubs.length ? 'Verein' : 'Trainer & Verein',
        roles,
        mode: 'trainer',
        home: () => router.navigate('/trainer'),
        items: [
          { key: 'trainer', label: 'Trainer', icon: 'Whistle', go: () => router.navigate('/trainer'), match: (p) => starts(p, TRAINER_PATHS) },
          ...(isStaff ? [{ key: 'termine', label: 'Termine', icon: 'Home' as IconName, go: () => router.navigate('/termine'), match: (p: string) => starts(p, ['/termin', '/trainingsplan', '/kasse', '/notizen']) }] : []),
          ...(isStaff
            ? [{ key: 'bewerten', label: 'Bewerten', icon: 'Star' as IconName, go: () => router.navigate({ pathname: '/bewerten', params: { als: 'trainer' } }), match: (p: string) => p.startsWith('/bewerten') }]
            : []),
        ],
      });
    }
    if (!isKid && (isOrgAdmin || isAdmin)) {
      groups.push({
        id: 'verwaltung',
        title: 'Verwaltung',
        roles: [...(isAdmin ? ['Super-Admin'] : []), ...adminUnits.map((u) => `${UNIT_LABEL[u.kind] ?? 'Admin'} · ${u.name}`)],
        mode: 'admin',
        home: () => router.navigate('/verwaltung'),
        items: [
          { key: 'verwaltung', label: 'Verwaltung', icon: 'Shield', go: () => router.navigate('/verwaltung'), match: (p) => p.startsWith('/verwaltung') },
          ...(isAdmin ? [{ key: 'admin', label: 'Admin', icon: 'Star' as IconName, go: () => router.navigate('/admin'), match: (p: string) => starts(p, ['/admin', '/werbung']) }] : []),
          ...(isAdmin ? [{ key: 'kpi', label: 'Zahlen', icon: 'Home' as IconName, go: () => router.navigate('/kennzahlen'), match: (p: string) => p.startsWith('/kennzahlen') }] : []),
        ],
      });
    }
    return groups;
  }, [players, staff, isStaff, hasStaffRequests, appMode, isOrgAdmin, isAdmin, adminUnits]);
}

/** Aktiver Bereich: aus der Seite, sonst der zuletzt genutzte, sonst die gewählte Rolle */
function useActiveGroup(groups: NavGroup[]) {
  const path = usePathname() || '/';
  const { appMode } = useStore();
  let id: GroupId | null = null;
  if (groups.some((g) => g.id === 'familie') && starts(path, FAMILY_PATHS)) id = 'familie';
  else if (groups.some((g) => g.id === 'trainer') && starts(path, TRAINER_PATHS)) id = 'trainer';
  else if (groups.some((g) => g.id === 'verwaltung') && starts(path, ADMIN_PATHS)) id = 'verwaltung';
  if (!id && path.startsWith('/bewerten') && groups.some((g) => g.id === 'trainer') && lastGroup === 'trainer') id = 'trainer';
  if (!id && lastGroup && groups.some((g) => g.id === lastGroup)) id = lastGroup;
  if (!id) id = groups.find((g) => g.mode === appMode)?.id ?? groups[0]?.id ?? null;
  if (id) lastGroup = id;
  return { group: groups.find((g) => g.id === id) ?? null, path };
}

const isKonto = (p: string) => starts(p, ['/konto', '/rolle', '/punkte', '/sponsoring', '/partner', '/seite']);

/** Gemeinsames Menü für alle Rollen: unten (Handy, iPad) oder links (PC) */
export function AppNav() {
  const { sideNav } = useLayout();
  const groups = useRoleGroups();
  const [sheet, setSheet] = useState(false);
  const [roles, setRoles] = useState(false);
  if (!groups.length) return null;
  return (
    <>
      {sideNav ? <SideNav groups={groups} onPlus={() => setSheet(true)} /> : <BottomBar groups={groups} onPlus={() => setSheet(true)} onRoles={() => setRoles(true)} />}
      <PlusSheet visible={sheet} onClose={() => setSheet(false)} />
      <RolesSheet visible={roles} groups={groups} onClose={() => setRoles(false)} />
    </>
  );
}

function BarButton({ label, icon, focused, onPress }: { label: string; icon: IconName | 'Roles'; focused: boolean; onPress: () => void }) {
  const theme = useTheme();
  const color = focused ? theme.primary : theme.textSecondary;
  const I = icon === 'Roles' ? null : Icon[icon];
  return (
    <Pressable onPress={onPress} style={styles.tab} accessibilityRole="button" aria-current={focused ? 'page' : undefined} accessibilityLabel={label}>
      <View style={{ width: 52, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: focused ? theme.primarySoft : 'transparent' }}>
        {I ? (
          <I size={22} color={color} strokeWidth={focused ? 2.4 : 2} />
        ) : (
          <Text style={{ color, fontFamily: Font.black, fontSize: 18, marginTop: -2 }}>⇄</Text>
        )}
      </View>
      <Text numberOfLines={1} style={{ fontSize: 11, fontFamily: focused ? Font.black : Font.semibold, color }}>
        {label}
      </Text>
    </Pressable>
  );
}

function BottomBar({ groups, onPlus, onRoles }: { groups: NavGroup[]; onPlus: () => void; onRoles: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { device } = useLayout();
  const { group, path } = useActiveGroup(groups);
  if (!group) return null;
  const multi = groups.length > 1;
  const items = group.items;
  const konto = group.id !== 'familie';
  return (
    <View
      role="navigation" aria-label="Hauptmenü"
      style={[
        styles.bar,
        Platform.OS === 'web' ? ({ position: 'fixed' } as object) : null,
        { backgroundColor: theme.bar, borderTopColor: theme.border, paddingBottom: Math.max(insets.bottom, 10) },
      ]}>
      <View style={{ flexDirection: 'row', width: '100%', maxWidth: device === 'tablet' ? 680 : undefined, alignSelf: 'center' }}>
        {group.id === 'familie' ? (
          <>
            {items.slice(0, 2).map((t) => (
              <BarButton key={t.key} label={t.label} icon={t.icon} focused={t.match(path)} onPress={t.go} />
            ))}
            <View style={styles.tab}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Eintragen"
                onPress={onPlus}
                style={({ pressed }) => [styles.plus, { backgroundColor: theme.primary, opacity: pressed ? 0.85 : 1 }]}>
                <Icon.Plus size={26} color={theme.primaryText} />
              </Pressable>
            </View>
            {items.slice(2).map((t) => (
              <BarButton key={t.key} label={t.label} icon={t.icon} focused={t.match(path)} onPress={t.go} />
            ))}
          </>
        ) : (
          items.map((t) => <BarButton key={t.key} label={t.label} icon={t.icon} focused={t.match(path)} onPress={t.go} />)
        )}
        {konto && <BarButton label="Konto" icon="User" focused={isKonto(path)} onPress={() => router.navigate('/konto')} />}
        {multi && <BarButton label="Rollen" icon="Roles" focused={false} onPress={onRoles} />}
      </View>
    </View>
  );
}

function SideNav({ groups, onPlus }: { groups: NavGroup[]; onPlus: () => void }) {
  const theme = useTheme();
  const { path } = useActiveGroup(groups);
  const Item = ({ label, icon, focused, onPress }: { label: string; icon: IconName; focused: boolean; onPress: () => void }) => {
    const I = Icon[icon];
    return (
      <Pressable
        accessibilityRole="button"
        aria-current={focused ? 'page' : undefined}
        accessibilityLabel={label}
        onPress={onPress}
        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 14,
          minHeight: 44,
          paddingHorizontal: 14,
          borderRadius: 12,
          backgroundColor: focused ? theme.primarySoft : hovered ? theme.backgroundElement : 'transparent',
          opacity: pressed ? 0.85 : 1,
        })}>
        <I size={20} color={focused ? theme.primary : theme.textSecondary} strokeWidth={focused ? 2.4 : 2} />
        <Text style={{ fontFamily: focused ? Font.black : Font.semibold, fontSize: 15, color: focused ? theme.primary : theme.text }}>{label}</Text>
      </Pressable>
    );
  };
  return (
    <View
      role="navigation" aria-label="Hauptmenü"
      style={[styles.side, Platform.OS === 'web' ? ({ position: 'fixed' } as object) : null, { backgroundColor: theme.bar, borderRightColor: theme.border }]}>
      <ScrollView contentContainerStyle={{ gap: 4, paddingBottom: 20 }} showsVerticalScrollIndicator={false}>
        <Pressable onPress={() => groups[0].home()} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 18 }}>
          <Logo size={36} />
          <Text style={{ fontFamily: Font.display, fontSize: 28, color: theme.text }}>
            GO<Text style={{ color: theme.primary }}>4</Text>PRO
          </Text>
        </Pressable>
        {groups.map((g) => (
          <View key={g.id} style={{ gap: 2, marginBottom: 14 }}>
            <Text style={{ fontFamily: Font.label, fontSize: 12, letterSpacing: 1.5, color: theme.textSecondary, textTransform: 'uppercase', paddingHorizontal: 14 }}>
              {g.title}
            </Text>
            {g.roles.map((r) => (
              <Text key={r} numberOfLines={1} style={{ fontFamily: Font.medium, fontSize: 11, color: theme.textSecondary, paddingHorizontal: 14 }}>
                {r}
              </Text>
            ))}
            <View style={{ height: 6 }} />
            {g.id === 'familie' && (
              <Pressable
                accessibilityRole="button"
                onPress={onPlus}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, borderRadius: 999, paddingHorizontal: 16, marginBottom: 6,
                  backgroundColor: theme.primary, opacity: pressed ? 0.85 : 1 })}>
                <Icon.Plus size={20} color={theme.primaryText} />
                <Text style={{ fontFamily: Font.black, fontSize: 15, color: theme.primaryText }}>Eintragen</Text>
              </Pressable>
            )}
            {g.items.map((t) => (
              <Item key={t.key} label={t.label} icon={t.icon} focused={t.match(path)} onPress={t.go} />
            ))}
          </View>
        ))}
        <Item label="Konto" icon="User" focused={isKonto(path)} onPress={() => router.navigate('/konto')} />
      </ScrollView>
    </View>
  );
}

/** Alle Rollen mit allen Menüpunkten (Handy) */
function RolesSheet({ visible, groups, onClose }: { visible: boolean; groups: NavGroup[]; onClose: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { setAppMode } = useStore();
  const pick = (g: NavGroup, fn: () => void) => {
    lastGroup = g.id;
    onClose();
    fn();
    setAppMode(g.mode).catch(() => {});
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Schließen">
        <Pressable style={[styles.sheet, { backgroundColor: theme.backgroundElement, paddingBottom: Math.max(insets.bottom, 16) + 8, maxHeight: '85%', width: '100%', maxWidth: 680, alignSelf: 'center' }]}>
          <H size={32}>Deine Rollen</H>
          <ScrollView contentContainerStyle={{ gap: 12 }}>
            {groups.map((g) => (
              <View key={g.id} style={{ gap: 8, padding: 14, borderRadius: 18, backgroundColor: theme.backgroundSelected }}>
                <Text style={{ fontFamily: Font.black, fontSize: 17, color: theme.text }}>{g.title}</Text>
                {g.roles.map((r) => (
                  <Text key={r} style={{ fontFamily: Font.medium, fontSize: 13, color: theme.textSecondary }}>
                    {r}
                  </Text>
                ))}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                  {g.items.map((t) => {
                    const I = Icon[t.icon];
                    return (
                      <Pressable
                        key={t.key}
                        accessibilityRole="button"
                        accessibilityLabel={`${g.title}: ${t.label}`}
                        onPress={() => pick(g, t.go)}
                        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, minHeight: 42, borderRadius: 999,
                          backgroundColor: theme.primarySoft, opacity: pressed ? 0.8 : 1 })}>
                        <I size={18} color={theme.primary} />
                        <Text style={{ fontFamily: Font.bold, fontSize: 14, color: theme.primary }}>{t.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
            <Pressable accessibilityRole="button" onPress={() => (onClose(), router.navigate('/konto'))} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: theme.text, fontFamily: Font.bold, fontSize: 15 }}>Konto & Einstellungen</Text>
            </Pressable>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function PlusSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const theme = useTheme();
  const { players } = useStore();
  const isKidAccount = players.some((p) => p.isMe && new Date().getFullYear() - p.birthYear < 18);
  const insets = useSafeAreaInsets();
  const { sideNav } = useLayout();
  const open = (path: '/training' | '/eintrag' | '/trainer' | '/bewerten') => {
    onClose();
    router.push(path);
  };
  return (
    <Modal visible={visible} transparent animationType={sideNav ? 'fade' : 'slide'} onRequestClose={onClose}>
      <Pressable style={[styles.backdrop, sideNav && { justifyContent: 'center', alignItems: 'center' }]} onPress={onClose} accessibilityLabel="Schließen">
        <Pressable
          style={[
            styles.sheet,
            { backgroundColor: theme.backgroundElement, paddingBottom: Math.max(insets.bottom, 16) + 16 },
            sideNav ? { borderRadius: 28, width: 460 } : { width: '100%', maxWidth: 640, alignSelf: 'center' },
          ]}>
          <H size={34}>Was hast du gemacht?</H>
          <SheetItem primary icon={<Icon.Star size={26} color={theme.primaryText} />} label="Bewerten · +10 Punkte" onPress={() => open('/bewerten')} />
          <SheetItem icon={<Icon.Ball size={26} color={theme.text} />} label="Übung eintragen" onPress={() => open('/training')} />
          <SheetItem icon={<Icon.Diary size={26} color={theme.text} />} label="Tagebuch-Eintrag" onPress={() => open('/eintrag')} />
          {!isKidAccount && <SheetItem icon={<Icon.Whistle size={26} color={theme.text} />} label="Als Trainer*in eintragen" onPress={() => open('/trainer')} />}
          <Pressable onPress={onClose} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: theme.textSecondary, fontFamily: Font.semibold, fontSize: 15 }}>Abbrechen</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function SheetItem({ icon, label, onPress, primary }: { icon: ReactNode; label: string; onPress: () => void; primary?: boolean }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.sheetItem,
        { backgroundColor: primary ? theme.primary : 'transparent', borderColor: primary ? theme.primary : theme.border, opacity: pressed ? 0.85 : 1 },
      ]}>
      {icon}
      <Text style={{ color: primary ? theme.primaryText : theme.text, fontFamily: primary ? Font.black : Font.bold, fontSize: 17 }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: 1, paddingTop: 8, zIndex: 50 },
  side: { position: 'absolute', left: 0, top: 0, bottom: 0, width: SIDE_NAV_WIDTH, borderRightWidth: 1, padding: 20, paddingTop: 28, gap: 4, zIndex: 50 },
  tab: { flex: 1, alignItems: 'center', gap: 3, minHeight: 52 },
  plus: { width: 54, height: 54, marginTop: -18, borderRadius: 27, alignItems: 'center', justifyContent: 'center', shadowColor: '#0E7A3D', shadowOpacity: 0.3, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
  backdrop: { flex: 1, backgroundColor: 'rgba(16,35,26,0.45)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, gap: 12 },
  sheetItem: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 66, paddingHorizontal: 18, borderRadius: 20, borderWidth: 1.5 },
});

