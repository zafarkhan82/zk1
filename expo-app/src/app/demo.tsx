import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { ROLES, demoSignIn, isDemoEmail } from '@/components/demo';
import { Icon } from '@/components/icons';
import { SectionHead } from '@/components/clean';
import { Button, Card, Logo, Row, Screen, T } from '@/components/ui';
import { Font } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth';
import { errorText } from '@/lib/supabase';

/** Sonderseite für Vorführungen: Rolle wählen, alles ausprobieren, jederzeit wechseln. Link: /zk1/demo */
export default function Demo() {
  const theme = useTheme();
  const { session, signOut } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const current = isDemoEmail(session?.user.email) ? session?.user.email?.split('@')[0] : null;

  const go = async (r: (typeof ROLES)[number]) => {
    setBusy(r.id);
    setError('');
    try {
      await demoSignIn(r.id);
      router.replace(r.to);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(null);
    }
  };

  const RoleRow = ({ r, first }: { r: (typeof ROLES)[number]; first: boolean }) => {
    const I = Icon[r.icon];
    const active = current === r.id;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Demo als ${r.title}`}
        disabled={!!busy}
        onPress={() => go(r)}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'flex-start',
          gap: 14,
          padding: 18,
          borderTopWidth: first ? 0 : 1,
          borderTopColor: theme.border,
          opacity: pressed || (busy && busy !== r.id) ? 0.7 : 1,
        })}>
        <View style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: active ? theme.accent : theme.primary }}>
          <I size={24} color="#FFFFFF" />
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <View style={{ gap: 2 }}>
            <Text style={{ color: theme.text, fontFamily: Font.black, fontSize: 18 }}>{busy === r.id ? 'Einen Moment …' : r.title}</Text>
            <Text style={{ color: theme.textSecondary, fontFamily: Font.medium, fontSize: 14 }}>{active ? 'Gerade aktiv · tippen zum Neustart' : r.text}</Text>
          </View>
          {r.main &&
            r.try.map((t) => (
              <Text key={t} style={{ color: theme.textSecondary, fontFamily: Font.medium, fontSize: 13, lineHeight: 18 }}>
                · {t}
              </Text>
            ))}
        </View>
        <View style={{ marginTop: 12 }}>
          <Icon.ArrowUpRight size={20} color={theme.text} />
        </View>
      </Pressable>
    );
  };
  const main = ROLES.filter((r) => r.main);
  const more = ROLES.filter((r) => !r.main);

  return (
    <Screen>
      <Row style={{ gap: 10 }}>
        <Logo size={36} />
        <Text style={{ color: theme.text, fontFamily: Font.display, fontSize: 28 }}>
          GO<Text style={{ color: theme.primary }}>4</Text>PRO
        </Text>
        <View style={{ marginLeft: 'auto', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, backgroundColor: theme.backgroundSelected }}>
          <Text style={{ color: theme.text, fontFamily: Font.black, fontSize: 12, letterSpacing: 1 }}>DEMO</Text>
        </View>
      </Row>

      <View style={{ borderRadius: 24, backgroundColor: theme.navy, overflow: 'hidden', padding: 22, gap: 10 }}>
        <View aria-hidden style={{ position: 'absolute', top: -40, bottom: -40, right: -150, width: 220, backgroundColor: theme.royal, transform: [{ skewX: '-18deg' }] }} />
        <Text style={{ fontFamily: Font.bold, fontSize: 13, letterSpacing: 1.4, color: theme.onNavySoft, textTransform: 'uppercase' }}>Demo · ohne Anmeldung</Text>
        <Text style={{ fontFamily: Font.display, fontSize: 38, lineHeight: 38, color: '#FFFFFF', textTransform: 'uppercase', maxWidth: '80%' }}>Go4Pro{'\n'}ausprobieren</Text>
        <Text style={{ fontFamily: Font.medium, fontSize: 16, lineHeight: 22, color: 'rgba(255,255,255,0.86)', maxWidth: '78%' }}>
          Die Fußball-App für Trainer, Eltern und Spieler. Rolle antippen und sofort loslegen.
        </Text>
      </View>

      {!!current && (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <T size={15} style={{ flex: 1 }}>
            Du bist als <T weight="800" size={15}>{ROLES.find((r) => r.id === current)?.title ?? current}</T> angemeldet.
          </T>
          <Button title="Weiter" onPress={() => router.replace(ROLES.find((r) => r.id === current)?.to ?? '/')} style={{ minHeight: 44 }} />
        </Card>
      )}

      <SectionHead title="Rolle wählen" />
      <View style={{ borderRadius: 20, backgroundColor: theme.backgroundElement, overflow: 'hidden' }}>
        {main.map((r, i) => (
          <RoleRow key={r.id} r={r} first={i === 0} />
        ))}
      </View>

      <SectionHead title="Weitere Rollen" />
      <View style={{ borderRadius: 20, backgroundColor: theme.backgroundElement, overflow: 'hidden' }}>
        {more.map((r, i) => (
          <RoleRow key={r.id} r={r} first={i === 0} />
        ))}
      </View>

      {!!error && (
        <Card>
          <T style={{ color: theme.danger }}>{error}</T>
        </Card>
      )}

      <View style={{ gap: 6, paddingHorizontal: 4 }}>
        <T size={14} weight="700">
          So funktioniert die Demo
        </T>
        <T size={13} color="textSecondary">
          Oben auf „Demo · Rolle“ tippen, um die Rolle zu wechseln. Verein und Staffel (3. Kreisklasse Offenbach, D-Junioren) sind echt, alle
          Personen, Bewertungen und Gutscheine sind erfunden. Jede Nacht um 00:01 Uhr wird alles zurückgesetzt – kaputt machen kannst du nichts.
        </T>
      </View>

      {!!session && (
        <Button
          title="Demo beenden"
          variant="secondary"
          onPress={async () => {
            await signOut();
            router.replace('/login');
          }}
        />
      )}
    </Screen>
  );
}
