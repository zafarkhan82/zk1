import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text } from 'react-native';

import { AvatarPicker } from '@/components/avatar';
import { PushCard } from '@/components/push-card';
import { Icon } from '@/components/icons';
import { Button, Card, Field, H, Label, Row, Screen, T } from '@/components/ui';
import { errorText, supabase } from '@/lib/supabase';
import { Font } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth';
import { useStore } from '@/lib/store';

const ROLE_LABEL = { eltern: 'Elternteil', spieler: 'Spieler*in', trainer: 'Trainer*in', admin: 'Vereins-/Verbands-Admin' } as const;

/** Konto für Trainer*innen und Admins ohne eigenes Spielerprofil */
export default function Konto() {
  const { session, signOut } = useAuth();
  const { appMode, staff, isOrgAdmin, isAdmin, players, myAvatar, setMyAvatar, displayName, isStaff, hasStaffRequests } = useStore();
  const showTrainer = isStaff || hasStaffRequests || appMode === 'trainer' || !isOrgAdmin;
  const theme = useTheme();
  const [name, setName] = useState(displayName ?? '');
  const [nameMsg, setNameMsg] = useState('');
  useEffect(() => setName(displayName ?? ''), [displayName]);
  const saveName = async () => {
    const { error } = await supabase.rpc('set_display_name', { p_name: name });
    setNameMsg(error ? errorText(error) : 'Gespeichert.');
  };
  const clubs = Array.from(new Map(staff.filter((s) => s.membershipStatus === 'approved').map((s) => [s.clubId, s])).values());

  const Link = ({ label, hint, onPress }: { label: string; hint?: string; onPress: () => void }) => (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        minHeight: 58,
        paddingHorizontal: 18,
        borderRadius: 18,
        backgroundColor: theme.backgroundElement,
        opacity: pressed ? 0.85 : 1,
      })}>
      <Text style={{ color: theme.text, fontFamily: Font.bold, fontSize: 16 }}>{label}</Text>
      <Row style={{ gap: 6 }}>
        {!!hint && <Text style={{ color: theme.textSecondary, fontFamily: Font.medium, fontSize: 13 }}>{hint}</Text>}
        <Icon.Chevron color={theme.textSecondary} />
      </Row>
    </Pressable>
  );

  return (
    <Screen>
      <H size={44}>Konto</H>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <AvatarPicker uri={myAvatar} name={displayName ?? session?.user.email} size={72} onSave={setMyAvatar} />
        <T size={13} color="textSecondary" style={{ flex: 1 }}>
          Dein Profilbild sehen Spieler*innen bei deinen Bewertungen. Es wird stark verkleinert gespeichert.
        </T>
      </Card>
      <Card style={{ gap: 8 }}>
        <Field label="Dein Name (sehen Spieler*innen bei deinen Bewertungen)" value={name} onChangeText={setName} maxLength={60} placeholder="z. B. Coach Zafar" />
        <Button title="Namen speichern" variant="secondary" disabled={name.trim().length < 2 || name.trim() === (displayName ?? '')} onPress={saveName} />
        {!!nameMsg && <T size={12}>{nameMsg}</T>}
      </Card>
      <PushCard />
      <Card>
        <Label>Angemeldet als</Label>
        <T weight="700">{session?.user.email}</T>
        <T size={13} color="textSecondary">
          Rolle: {appMode ? ROLE_LABEL[appMode] : 'noch nicht gewählt'}
          {isAdmin ? ' · Super-Admin' : ''}
        </T>
      </Card>

      {clubs.length > 0 && (
        <Card style={{ gap: 6 }}>
          <Label>Deine Vereine</Label>
          {clubs.map((c) => (
            <T key={c.clubId} size={14}>
              {c.clubName} · {c.role === 'club_admin' ? 'Admin' : 'Trainer*in'}
            </T>
          ))}
        </Card>
      )}

      {showTrainer && <Link label="Trainer-Bereich" hint="Teams & Freigaben" onPress={() => router.navigate('/trainer')} />}
      {isStaff && <Link label="Bewerten" hint="als Trainer*in" onPress={() => router.push({ pathname: '/bewerten', params: { als: 'trainer' } })} />}
      <Link label="Punkte & Gutscheine" onPress={() => router.push('/punkte')} />
      <Link label="Meine Seite" hint="ab 300 Punkten" onPress={() => router.push('/seite')} />
      <Link label="Sponsoring-Börse" onPress={() => router.push('/sponsoring')} />
      <Link label="Partner werden" hint="Gutscheine anbieten" onPress={() => router.push('/partner')} />
      {isOrgAdmin && <Link label="Verwaltung" hint="Kreis, Verband, Bundesland" onPress={() => router.navigate('/verwaltung')} />}
      {isAdmin && <Link label="Admin-Bereich" hint="Zahlungen, Lizenzen, Werbung" onPress={() => router.push('/admin')} />}
      <Link label="Rolle ändern" onPress={() => router.push('/rolle')} />
      {players.length === 0 && <Link label="Kind anlegen" hint="als Elternteil" onPress={() => router.push({ pathname: '/onboarding', params: { rolle: 'eltern' } })} />}

      <Row style={{ gap: 14, justifyContent: 'center', flexWrap: 'wrap' }}>
        {(['impressum', 'datenschutz', 'nutzungsbedingungen'] as const).map((p) => (
          <Pressable key={p} accessibilityRole="link" onPress={() => router.push(`/${p}`)}>
            <Text style={{ color: theme.textSecondary, fontFamily: Font.medium, fontSize: 13, textDecorationLine: 'underline' }}>
              {p === 'impressum' ? 'Impressum' : p === 'datenschutz' ? 'Datenschutz' : 'Nutzungsbedingungen'}
            </Text>
          </Pressable>
        ))}
      </Row>
      <Card>
        <Button title="Abmelden" variant="danger" onPress={() => signOut()} />
      </Card>
    </Screen>
  );
}
