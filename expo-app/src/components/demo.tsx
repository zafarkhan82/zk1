import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icons';
import { Card, Label, T } from '@/components/ui';
import { Font } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth';
import { errorText, supabase } from '@/lib/supabase';

export const DEMO_DOMAIN = '@demo.go4pro.invalid';
export const isDemoEmail = (e?: string | null) => !!e && e.endsWith(DEMO_DOMAIN);

const ROLES: { id: string; title: string; text: string; icon: 'Ball' | 'User' | 'Whistle' | 'Shield' | 'Star'; to: '/' | '/partner' }[] = [
  { id: 'kind', title: 'Spieler: Leo, 11', text: 'Bewerten, Bewertungen live, Karte, Punkte', icon: 'Ball', to: '/' },
  { id: 'eltern', title: 'Eltern: Sandra', text: 'Zwei Kinder, Zustimmungen, Gutscheine', icon: 'User', to: '/' },
  { id: 'trainer', title: 'Trainer: Coach Marco', text: 'Begegnungen, Team bewerten, Sponsoring', icon: 'Whistle', to: '/' },
  { id: 'admin', title: 'Admin: Kreis Offenbach', text: 'Vereine freigeben, Staffeln, Verein', icon: 'Shield', to: '/' },
  { id: 'partner', title: 'Partner: Sporthaus Main', text: 'Gutscheine anbieten, Teams sponsern', icon: 'Star', to: '/partner' },
];

/** Vorführ-Demo: ein Tipp meldet in einem Demo-Konto an (ohne E-Mail). Daten sind erfunden und werden nachts zurückgesetzt. */
export function DemoLogin({ onTarget }: { onTarget: (to: '/' | '/partner') => void }) {
  const theme = useTheme();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const go = async (r: (typeof ROLES)[number]) => {
    setBusy(r.id);
    setError('');
    try {
      const { data, error } = await supabase.functions.invoke('demo-login', { body: { role: r.id } });
      if (error || !data?.token_hash) throw error ?? new Error('Demo gerade nicht erreichbar.');
      onTarget(r.to);
      const v = await supabase.auth.verifyOtp({ token_hash: data.token_hash, type: 'magiclink' });
      if (v.error) throw v.error;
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
  const { session, signOut } = useAuth();
  if (!isDemoEmail(session?.user.email)) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 4, left: 0, right: 0, alignItems: 'center', zIndex: 40 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Demo beenden"
        onPress={async () => {
          await signOut();
          router.replace('/login');
        }}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999,
          backgroundColor: theme.gold, opacity: pressed ? 0.8 : 0.95 })}>
        <Text style={{ color: theme.onGold, fontFamily: Font.black, fontSize: 11, letterSpacing: 1 }}>DEMO</Text>
        <Text style={{ color: theme.onGold, fontFamily: Font.bold, fontSize: 11 }}>beenden ✕</Text>
      </Pressable>
    </View>
  );
}
