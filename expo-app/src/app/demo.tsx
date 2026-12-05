import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { ROLES, demoSignIn, isDemoEmail } from '@/components/demo';
import { Icon } from '@/components/icons';
import { Button, Card, H, Label, Logo, Row, Screen, T } from '@/components/ui';
import { Font } from '@/constants/theme';
import { useLayout } from '@/hooks/use-layout';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth';
import { errorText } from '@/lib/supabase';

/** Sonderseite für Vorführungen: Rolle wählen, alles ausprobieren, jederzeit wechseln. Link: /zk1/demo */
export default function Demo() {
  const theme = useTheme();
  const { session, signOut } = useAuth();
  const { gridColumns } = useLayout();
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

  return (
    <Screen wide>
      <Row style={{ gap: 10 }}>
        <Logo size={40} />
        <Text style={{ color: theme.text, fontFamily: Font.display, fontSize: 30 }}>
          GO<Text style={{ color: theme.primary }}>4</Text>PRO
        </Text>
        <View style={{ marginLeft: 'auto', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: theme.gold }}>
          <Text style={{ color: theme.onGold, fontFamily: Font.black, fontSize: 12, letterSpacing: 1 }}>DEMO</Text>
        </View>
      </Row>

      <View style={{ gap: 8 }}>
        <H size={46}>Erlebe Go4Pro in jeder Rolle</H>
        <T color="textSecondary">
          Die Fußball-App für E- bis A-Jugend: Nach jedem Training und Spiel bewerten sich Mitspieler*innen, Trainer*innen und Gegner mit 1 bis 6 Sternen.
          Jede*r sieht live, wer wie bewertet hat. Wer bewertet, sammelt Punkte und löst sie bei Partnern ein – und starke Teams und Talente finden Sponsoren.
        </T>
      </View>

      <Card style={{ gap: 6, backgroundColor: theme.primarySoft }}>
        <Label color="primary">So funktioniert die Demo</Label>
        <T size={14}>1. Rolle antippen – du bist sofort angemeldet, ohne E-Mail.</T>
        <T size={14}>2. Alles ausprobieren: bewerten, Gutscheine einlösen, Begegnungen anlegen, freigeben …</T>
        <T size={14}>3. Oben auf „DEMO · Rolle wechseln“ tippen, um die nächste Rolle zu sehen.</T>
        <T size={12} color="textSecondary">
          Verein und Staffel (3. Kreisklasse Offenbach, D-Junioren) sind echt, alle Personen, Bewertungen und Gutscheine sind erfunden.
          Jede Nacht um 00:01 Uhr wird alles auf den Ausgangsstand zurückgesetzt – kaputt machen kannst du nichts.
        </T>
      </Card>

      {!!current && (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderColor: theme.gold, borderWidth: 1 }}>
          <T size={14} style={{ flex: 1 }}>
            Du bist gerade als <T weight="800" size={14}>{ROLES.find((r) => r.id === current)?.title ?? current}</T> angemeldet.
          </T>
          <Button title="Weiter" variant="secondary" onPress={() => router.replace(ROLES.find((r) => r.id === current)?.to ?? '/')} style={{ minHeight: 38 }} />
        </Card>
      )}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 }}>
        {ROLES.map((r) => {
          const I = Icon[r.icon];
          const active = current === r.id;
          return (
            <View key={r.id} style={{ width: `${100 / Math.min(gridColumns, 3)}%`, padding: 6 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Demo als ${r.title}`}
                disabled={!!busy}
                onPress={() => go(r)}
                style={({ pressed }) => ({
                  flexGrow: 1,
                  gap: 10,
                  padding: 16,
                  borderRadius: 22,
                  backgroundColor: theme.backgroundElement,
                  borderWidth: 1.5,
                  borderColor: active ? theme.gold : 'transparent',
                  opacity: pressed || (busy && busy !== r.id) ? 0.7 : 1,
                })}>
                <Row style={{ gap: 12 }}>
                  <View style={{ width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.primarySoft }}>
                    <I size={26} color={theme.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: theme.text, fontFamily: Font.black, fontSize: 17 }}>{busy === r.id ? 'Einen Moment …' : r.title}</Text>
                    <Text style={{ color: theme.textSecondary, fontFamily: Font.medium, fontSize: 12 }}>{r.text}</Text>
                  </View>
                </Row>
                <View style={{ gap: 4 }}>
                  {r.try.map((t) => (
                    <Row key={t} style={{ gap: 8, alignItems: 'flex-start' }}>
                      <Text style={{ color: theme.primary, fontFamily: Font.black, fontSize: 13 }}>›</Text>
                      <Text style={{ flex: 1, color: theme.text, fontFamily: Font.medium, fontSize: 13, lineHeight: 18 }}>{t}</Text>
                    </Row>
                  ))}
                </View>
                <View style={{ minHeight: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: active ? theme.gold : theme.primary }}>
                  <Text style={{ color: active ? theme.onGold : theme.primaryText, fontFamily: Font.black, fontSize: 15 }}>
                    {active ? 'Neu starten' : 'Als diese Rolle starten'}
                  </Text>
                </View>
              </Pressable>
            </View>
          );
        })}
      </View>

      {!!error && (
        <Card style={{ borderColor: theme.danger }}>
          <T style={{ color: theme.danger }}>{error}</T>
        </Card>
      )}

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
      <T size={12} color="textSecondary" style={{ textAlign: 'center' }}>
        Interesse als Partner oder Sponsor? In der Rolle „Partner“ siehst du, wie Gutscheine und Sponsoring-Angebote funktionieren.
      </T>
    </Screen>
  );
}
