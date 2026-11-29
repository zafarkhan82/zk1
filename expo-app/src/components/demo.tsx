import { router, usePathname } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icons';
import { Card, Label, T } from '@/components/ui';
import { Font } from '@/constants/theme';
import { useLayout } from '@/hooks/use-layout';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth';
import { errorText, supabase } from '@/lib/supabase';

export const DEMO_DOMAIN = '@demo.go4pro.invalid';
export const isDemoEmail = (e?: string | null) => !!e && e.endsWith(DEMO_DOMAIN);

export type DemoTarget = '/' | '/partner';
export const ROLES: { id: string; title: string; text: string; icon: 'Ball' | 'User' | 'Whistle' | 'Shield' | 'Star'; to: DemoTarget; try: string[] }[] = [
  {
    id: 'kind', title: 'Spieler: Leo, 11', text: 'Bewerten, Bewertungen live, Karte, Punkte', icon: 'Ball', to: '/',
    try: ['Heute: Wer hat mich wie bewertet – live', 'Plus-Taste → Bewerten: Mitspieler*innen mit 1–6 Sternen bewerten (+10 Punkte)',
          'Ich → Karte, Gold-Stufe und Gesamtwertung', 'Punkte → Gutschein bei den Eltern anfragen, Prüfcode des eingelösten Gutscheins ansehen', 'Team → Tabelle der 3. Kreisklasse, letzte und nächste Spiele'],
  },
  {
    id: 'eltern', title: 'Eltern: Sandra', text: 'Zwei Kinder, Zustimmungen, Gutscheine', icon: 'User', to: '/',
    try: ['Oben zwischen Leo und Mia wechseln', 'Ich → Profilbild hochladen, Zustimmungen setzen', 'Meine Seite → Leos öffentliche Seite',
          'Heute → Leos Gutschein-Anfrage freigeben (Punkte → Freigeben)', 'Sponsoring-Börse'],
  },
  {
    id: 'trainer', title: 'Trainer: Coach Marco', text: 'Begegnungen, Team bewerten, Sponsoring', icon: 'Whistle', to: '/',
    try: ['Bewerten → ganzes Team in 6 Kategorien bewerten', '+ Begegnung: Training oder Spiel anlegen', 'Trainer → offene Beitrittsanfrage von Kenan',
          'Sponsoring → Angebot von Sporthaus Main annehmen', 'Konto → eigene Trainer-Seite'],
  },
  {
    id: 'admin', title: 'Admin: Kreis Offenbach', text: 'Vereine freigeben, Staffeln, Admins', icon: 'Shield', to: '/',
    try: ['Verwaltung → Vereinsantrag „SC Neuzugang“ freigeben', 'Staffeln und Tabellen des Kreises Offenbach ansehen', 'Vereine und ihre Admins im Kreis verwalten',
          'Vereine per Foto/PDF importieren', 'Vereins-Admins per Einladung ernennen (in der Demo ohne E-Mail)'],
  },
  {
    id: 'partner', title: 'Partner: Sporthaus Main', text: 'Gutscheine anbieten, Teams sponsern', icon: 'Star', to: '/partner',
    try: ['Gutschein im Geschäft prüfen: Prüfcode G4P-LEO8KV eingeben und als benutzt markieren', 'Gutscheine anlegen, bearbeiten, pausieren', 'Sponsoring-Börse → Team-Gesuch ansehen und Angebot machen', 'Sehen, wie viele Gutscheine eingelöst wurden'],
  },
];

/** In ein Demo-Konto wechseln (vorher abmelden, falls jemand angemeldet ist) */
export async function demoSignIn(role: string) {
  const { data, error } = await supabase.functions.invoke('demo-login', { body: { role } });
  if (error || !data?.token_hash) throw error ?? new Error('Demo gerade nicht erreichbar.');
  const cur = await supabase.auth.getSession();
  if (cur.data.session) await supabase.auth.signOut();
  const v = await supabase.auth.verifyOtp({ token_hash: data.token_hash, type: 'magiclink' });
  if (v.error) throw v.error;
}

/** Vorführ-Demo: ein Tipp meldet in einem Demo-Konto an (ohne E-Mail). Daten sind erfunden und werden nachts zurückgesetzt. */
export function DemoLogin({ onTarget }: { onTarget: (to: '/' | '/partner') => void }) {
  const theme = useTheme();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const go = async (r: (typeof ROLES)[number]) => {
    setBusy(r.id);
    setError('');
    try {
      onTarget(r.to);
      await demoSignIn(r.id);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(null);
    }
  };
  return (
    <Card style={{ gap: 10, borderColor: theme.gold, borderWidth: 1 }}>
      <Label color="gold">Demo ansehen</Label>
      <T size={13} color="textSecondary">
        Probier Go4Pro in einer Rolle aus – ohne Anmeldung. Alle Personen und Daten sind erfunden und werden jede Nacht um 00:01 Uhr zurückgesetzt.
      </T>
      {ROLES.map((r) => {
        const I = Icon[r.icon];
        return (
          <Pressable
            key={r.id}
            accessibilityRole="button"
            accessibilityLabel={`Demo als ${r.title}`}
            disabled={!!busy}
            onPress={() => go(r)}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              padding: 12,
              borderRadius: 16,
              backgroundColor: theme.backgroundSelected,
              opacity: pressed || (busy && busy !== r.id) ? 0.6 : 1,
            })}>
            <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.primarySoft }}>
              <I size={22} color={theme.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.text, fontFamily: Font.bold, fontSize: 15 }}>{busy === r.id ? 'Einen Moment …' : r.title}</Text>
              <Text style={{ color: theme.textSecondary, fontFamily: Font.medium, fontSize: 12 }}>{r.text}</Text>
            </View>
            <Icon.Chevron color={theme.textSecondary} />
          </Pressable>
        );
      })}
      {!!error && <T size={13} style={{ color: theme.danger }}>{error}</T>}
    </Card>
  );
}

/** Kleines Abzeichen oben rechts, solange ein Demo-Konto angemeldet ist */
export function DemoBadge() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const path = usePathname();
  const { sideNav } = useLayout();
  if (path === '/demo' || !isDemoEmail(session?.user.email)) return null;
  return (
    <View pointerEvents="box-none" style={[{ position: 'absolute', bottom: insets.bottom + (sideNav ? 16 : 92), right: 12, zIndex: 40 }, Platform.OS === 'web' ? ({ position: 'fixed' } as object) : null]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Demo: Rolle wechseln"
        onPress={() => router.push('/demo')}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 8,
          backgroundColor: theme.gold, opacity: pressed ? 0.8 : 0.95 })}>
        <Text style={{ color: theme.onGold, fontFamily: Font.black, fontSize: 11, letterSpacing: 1 }}>DEMO</Text>
        <Text style={{ color: theme.onGold, fontFamily: Font.bold, fontSize: 11 }}>Rolle wechseln ⇄</Text>
      </Pressable>
    </View>
  );
}
