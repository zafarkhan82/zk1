import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed/700Bold';
import { BarlowCondensed_800ExtraBold } from '@expo-google-fonts/barlow-condensed/800ExtraBold';
import { BarlowCondensed_900Black } from '@expo-google-fonts/barlow-condensed/900Black';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Inter_800ExtraBold } from '@expo-google-fonts/inter/800ExtraBold';
import { useFonts } from 'expo-font';
import { DefaultTheme, ThemeProvider, type ErrorBoundaryProps } from 'expo-router';
import { Stack } from 'expo-router/stack';
import { router, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';

import { AppNav, useRoleGroups } from '@/components/app-nav';
import { DemoBadge } from '@/components/demo';
import { LiveRatingToast } from '@/components/live-ratings';
import { registerServiceWorker } from '@/lib/push';
import { installErrorReporting, reportError } from '@/lib/errors';
import { StartAnimation } from '@/components/splash';
import { Colors } from '@/constants/theme';
import { SIDE_NAV_WIDTH, useLayout } from '@/hooks/use-layout';
import { AuthProvider, useAuth } from '@/lib/auth';
import { StoreProvider, useStore } from '@/lib/store';

SplashScreen.preventAutoHideAsync();

/** Statt einer weißen Seite: Fehler anzeigen und Neuladen anbieten. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  reportError(error);
  return (
    <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 80, gap: 16 }} style={{ backgroundColor: '#F4F7F5' }}>
      <Text style={{ fontSize: 40 }}>🤕</Text>
      <Text style={{ fontSize: 22, fontWeight: '800', color: '#0E1A12' }}>Da ist etwas schiefgelaufen</Text>
      <Text style={{ fontSize: 14, color: '#5B6B61' }}>Bitte mach einen Screenshot dieser Seite, damit wir den Fehler beheben können.</Text>
      <Text selectable style={{ fontSize: 13, color: '#C93A3A', fontFamily: Platform.select({ web: 'monospace', default: undefined }) }}>
        {error.name}: {error.message}
        {'\n\n'}
        {(error.stack ?? '').split('\n').slice(0, 6).join('\n')}
      </Text>
      <Pressable
        onPress={() => {
          if (Platform.OS === 'web' && typeof window !== 'undefined') window.location.reload();
          else retry();
        }}
        style={{ backgroundColor: '#118C4F', borderRadius: 14, padding: 14, alignItems: 'center' }}>
        <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>Neu laden</Text>
      </Pressable>
    </ScrollView>
  );
}

function RootStack() {
  const auth = useAuth();
  const store = useStore();
  const c = Colors.dark;
  const [fontsLoaded, fontError] = useFonts({
    BarlowCondensed_700Bold,
    BarlowCondensed_800ExtraBold,
    BarlowCondensed_900Black,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  });

  // Nur beim allerersten Start warten. Danach bleibt die Navigation immer stehen –
  // spätere Ladezustände (z. B. nach dem Anmelden) zeigen die Screens selbst an.
  const [booted, setBooted] = useState(false);
  const [intro, setIntro] = useState(true);
  useEffect(() => {
    registerServiceWorker();
    installErrorReporting();
  }, []);
  const pathname = usePathname() || '/';
  const { sideNav } = useLayout();
  // Menü auf allen Seiten – außer Anmeldung und Spieler-Anlage (dort gibt es noch nichts zu navigieren)
  const hidden = ['/login', '/onboarding', '/einladung', '/rolle'].includes(pathname) || pathname.startsWith('/p/') || pathname.startsWith('/f/') || pathname.startsWith('/feedback/') || ['/demo', '/impressum', '/datenschutz', '/nutzungsbedingungen'].includes(pathname);
  // Ein Menü für alle Rollen (Familie, Trainer & Verein, Verwaltung) – jede zugewiesene Rolle bringt ihren Bereich mit
  const groups = useRoleGroups();
  const showNav = !!auth.session && store.ready && !hidden && groups.length > 0;
  const showStaffNav = false;
  // Start: bei mehreren Rollen mit der zuletzt gewählten beginnen (einmal beim Öffnen)
  const startDone = useRef(false);
  useEffect(() => {
    if (startDone.current || !booted || !auth.session || !store.ready) return;
    startDone.current = true;
    if (pathname !== '/' || store.players.length === 0) return;
    if (store.appMode === 'trainer' && groups.some((g) => g.id === 'trainer')) router.replace('/trainer');
    else if (store.appMode === 'admin' && groups.some((g) => g.id === 'verwaltung')) router.replace('/verwaltung');
  }, [booted, auth.session, store.ready, store.appMode, store.players.length, pathname, groups]);
  const initialReady = (fontsLoaded || !!fontError) && auth.ready && (!auth.session || store.ready);
  useEffect(() => {
    if (initialReady && !booted) {
      setBooted(true);
      SplashScreen.hideAsync();
    }
  }, [initialReady, booted]);

  if (!booted) return null;

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <View style={{ flex: 1, paddingLeft: (showNav || showStaffNav) && sideNav ? SIDE_NAV_WIDTH : 0 }}>
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: c.background },
        headerTintColor: c.text,
        headerTitleStyle: { fontFamily: 'BarlowCondensed_800ExtraBold', fontSize: 22 },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: c.background },
        headerBackTitle: 'Zurück',
      }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="login" options={{ headerShown: false, gestureEnabled: false }} />
      <Stack.Screen name="onboarding" options={{ title: 'Spieler anlegen' }} />
      <Stack.Screen name="uebung/[id]" options={{ title: 'Übung' }} />
      <Stack.Screen name="eintrag" options={{ title: 'Neuer Tagebucheintrag' }} />
      <Stack.Screen name="premium" options={{ title: 'Premium' }} />
      <Stack.Screen name="tagebuch" options={{ title: 'Tagebuch' }} />
      <Stack.Screen name="challenges" options={{ title: 'Challenges' }} />
      <Stack.Screen name="verlauf" options={{ title: 'Verlauf', headerTitle: '' }} />
      <Stack.Screen name="rangliste" options={{ title: 'Rangliste', headerTitle: '' }} />
      <Stack.Screen name="nachrichten" options={{ title: 'Nachrichten', headerTitle: '' }} />
      <Stack.Screen name="nachricht-neu" options={{ title: 'Nachricht schreiben' }} />
      <Stack.Screen name="werbung" options={{ title: 'Werbung' }} />
      <Stack.Screen name="verwaltung/index" options={{ title: 'Verwaltung', headerTitle: '' }} />
      <Stack.Screen name="verwaltung/[id]" options={{ title: 'Gebiet', headerTitle: '' }} />
      <Stack.Screen name="admin" options={{ title: 'Admin' }} />
      <Stack.Screen name="trainer/index" options={{ title: 'Trainer-Bereich' }} />
      <Stack.Screen name="trainer/team/[id]" options={{ title: 'Team' }} />
      <Stack.Screen name="trainer/feedback/index" options={{ title: 'Spiel-Feedback', headerTitle: '' }} />
      <Stack.Screen name="trainer/feedback/[id]" options={{ title: 'Spiel-Feedback', headerTitle: '' }} />
      <Stack.Screen name="trainer/feedback/spieler/[id]" options={{ title: 'Spiel-Feedback · Saison', headerTitle: '' }} />
      <Stack.Screen name="verein/[id]" options={{ title: 'Verein' }} />
      <Stack.Screen name="karte" options={{ title: 'Spielerkarte', headerTitle: '' }} />
      <Stack.Screen name="einladung" options={{ title: 'Einladung', headerShown: false }} />
      <Stack.Screen name="rolle" options={{ title: 'Rolle', headerShown: false }} />
      <Stack.Screen name="konto" options={{ title: 'Konto', headerShown: false }} />
      <Stack.Screen name="spieler/[code]" options={{ title: 'Spieler', headerTitle: '' }} />
      <Stack.Screen name="bewerten" options={{ title: 'Bewerten', headerTitle: '' }} />
      <Stack.Screen name="bewertungen" options={{ title: 'Bewertungen', headerTitle: '' }} />
      <Stack.Screen name="begegnung-neu" options={{ title: 'Begegnung', headerTitle: '' }} />
      <Stack.Screen name="punkte" options={{ title: 'Punkte', headerTitle: '' }} />
      <Stack.Screen name="partner" options={{ title: 'Partner', headerTitle: '' }} />
      <Stack.Screen name="sponsoring" options={{ title: 'Sponsoring', headerTitle: '' }} />
      <Stack.Screen name="seite" options={{ title: 'Meine Seite', headerTitle: '' }} />
      <Stack.Screen name="p/[slug]" options={{ title: 'Go4Pro', headerShown: false }} />
      <Stack.Screen name="f/[token]" options={{ title: 'Feedback nach dem Spiel', headerShown: false }} />
      <Stack.Screen name="feedback/[id]" options={{ title: 'Feedback nach dem Spiel', headerTitle: '' }} />
      <Stack.Screen name="demo" options={{ title: 'Go4Pro Demo', headerShown: false }} />
      <Stack.Screen name="kennzahlen" options={{ title: 'Kennzahlen', headerTitle: '' }} />
      <Stack.Screen name="impressum" options={{ title: 'Impressum' }} />
      <Stack.Screen name="termine" options={{ title: 'Termine', headerTitle: '', headerTransparent: true, headerStyle: { backgroundColor: 'transparent' }, headerTintColor: '#FFFFFF' }} />
      <Stack.Screen name="vergleich" options={{ title: 'Vergleich', headerTitle: '' }} />
      <Stack.Screen name="termin-neu" options={{ title: 'Termin', headerTitle: '' }} />
      <Stack.Screen name="termin/[id]" options={{ title: 'Termin', headerTitle: '' }} />
      <Stack.Screen name="trainingsplan" options={{ title: 'Trainingsplan', headerTitle: '' }} />
      <Stack.Screen name="notizen/[player]" options={{ title: 'Notizen', headerTitle: '' }} />
      <Stack.Screen name="kasse/[team]" options={{ title: 'Teamkasse', headerTitle: '' }} />
      <Stack.Screen name="datenschutz" options={{ title: 'Datenschutz' }} />
      <Stack.Screen name="nutzungsbedingungen" options={{ title: 'Nutzungsbedingungen' }} />
    </Stack>
      </View>
      {showNav && <AppNav />}
      <DemoBadge />
      {!!auth.session && <LiveRatingToast playerId={store.players.length ? (store.state.profile?.id ?? null) : null} />}
      {intro && !pathname.startsWith('/p/') && !pathname.startsWith('/f/') && <StartAnimation onDone={() => setIntro(false)} />}
    </View>
  );
}

const NavTheme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: Colors.dark.background, card: Colors.dark.background, text: Colors.dark.text, primary: Colors.dark.primary, border: Colors.dark.border },
};

export default function RootLayout() {
  return (
    <ThemeProvider value={NavTheme}>
      <AuthProvider>
        <StoreProvider>
          <RootStack />
        </StoreProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
