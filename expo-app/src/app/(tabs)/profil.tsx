import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/icons';
import { InviteBox } from '@/components/invite-form';
import { Avatar, AvatarPicker } from '@/components/avatar';
import { ListCard, ListRow, NavyHeader, NavyPill, Tabs, TeamMatches } from '@/components/clean';
import { LeagueTable } from '@/components/league-table';
import { SafetyCard } from '@/components/safety-card';
import { FamilyNotes } from '@/components/family-notes';
import { HighlightVideos } from '@/components/videos';
import { PushCard } from '@/components/push-card';
import { PlayerCard, TIER_STYLE } from '@/components/player-card';
import { Button, Card, Checkbox, Chip, Columns, H, More, Progress, Row, Screen, SectionTitle, T, Wrap } from '@/components/ui';
import { Font } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth';
import { badges, confirmedXp, levelInfo, totalXp } from '@/lib/game';
import { useAdminScope } from '@/lib/org';
import { usePlayerRating } from '@/lib/rating';
import { nextTier, shownTier, tierFor, type Tier } from '@/lib/rating';
import { useStore } from '@/lib/store';
import { errorText } from '@/lib/supabase';

export default function Ich() {
  const { session, signOut } = useAuth();
  const { state, group, players, premium, isAdmin, isStaff, teams, selectPlayer, setPublicConsent, appMode, setPlayerAvatar, setLandingConsent } = useStore();
  const theme = useTheme();
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'profil' | 'spiele' | 'tabelle' | 'stats'>('profil');
  const profile = state.profile!;
  const kidAccount = profile.isMe && new Date().getFullYear() - profile.birthYear < 18;
  const rating = usePlayerRating(profile.id, state.logs.length);
  const { scope, hasAny } = useAdminScope();
  const xp = totalXp(state);
  const lvl = levelInfo(xp);
  const list = badges(state, group);
  const earned = list.filter((b) => b.earned).length;
  const confirmed = state.logs.filter((l) => l.status === 'confirmed').length;
  const golds = state.logs.filter((l) => l.level === 'gold' && l.achieved).length;
  const team = teams.find((t) => t.status === 'approved');

  const toggleConsent = async (v: boolean) => {
    setError('');
    try {
      await setPublicConsent(v);
    } catch (e) {
      setError(errorText(e));
    }
  };

  const LinkRow = ({ label, hint, onPress, highlight }: { label: string; hint?: string; onPress: () => void; highlight?: boolean }) => (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        minHeight: 60,
        paddingHorizontal: 18,
        borderRadius: 18,
        backgroundColor: highlight ? 'transparent' : theme.backgroundElement,
        borderWidth: highlight ? 1.5 : 0,
        borderColor: theme.primary,
        opacity: pressed ? 0.85 : 1,
      })}>
      <Text style={{ color: theme.text, fontFamily: Font.bold, fontSize: 16 }}>{label}</Text>
      <Row style={{ gap: 6 }}>
        {!!hint && <Text style={{ color: highlight ? theme.primary : theme.textSecondary, fontFamily: Font.medium, fontSize: 14 }}>{hint}</Text>}
        <Icon.Chevron color={highlight ? theme.primary : theme.textSecondary} />
      </Row>
    </Pressable>
  );

  return (
    <Screen
      wide
      header={
        <NavyHeader>
          <Row style={{ gap: 16 }}>
            <Avatar uri={players.find((p) => p.id === profile.id)?.avatar} name={profile.nickname} size={84} ring="#FFFFFF" />
            <View style={{ flex: 1, gap: 8 }}>
              <Text numberOfLines={1} style={{ fontFamily: Font.display, fontSize: 36, lineHeight: 38, color: '#FFFFFF', textTransform: 'uppercase' }}>
                {profile.nickname}
              </Text>
              {team && <NavyPill text={team.clubName} />}
            </View>
          </Row>
          <Wrap>
            {profile.position && profile.position !== 'Noch offen' && <NavyPill text={profile.position} />}
            <NavyPill text={`${group}-Jugend`} />
            {rating && <NavyPill text={`${shownTier(rating.overall, rating.bestTier).label} · ${rating.overall}`} />}
          </Wrap>
        </NavyHeader>
      }>
      {players.length > 1 && (
        <Wrap>
          {players.map((p) => (
            <Chip key={p.id} label={p.nickname} selected={p.id === profile.id} onPress={() => selectPlayer(p.id)} />
          ))}
        </Wrap>
      )}
      <Tabs
        tabs={[
          { id: 'profil', label: 'Profil' },
          { id: 'spiele', label: 'Spiele' },
          { id: 'tabelle', label: 'Tabelle' },
          { id: 'stats', label: 'Statistik' },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'spiele' &&
        (team ? (
          <TeamMatches teamId={team.teamId} own={`${team.clubName} ${team.teamName}`} />
        ) : (
          <Card>
            <T color="textSecondary">Sobald {profile.isMe ? 'du' : profile.nickname} in einem Team {profile.isMe ? 'bist' : 'ist'}, stehen hier die Spiele.</T>
          </Card>
        ))}
      {tab === 'tabelle' &&
        (team ? (
          <LeagueTable teamId={team.teamId} />
        ) : (
          <Card>
            <T color="textSecondary">Die Tabelle erscheint, sobald ein Team zugeordnet ist.</T>
          </Card>
        ))}
      {tab === 'stats' && (
        <>
          <ListCard>
            <ListRow first title="Gesamtwertung" right={rating ? String(rating.overall) : '–'} />
            <ListRow title="Stufe" right={rating ? shownTier(rating.overall, rating.bestTier).label : '–'} />
            <ListRow title="Trainings eingetragen" right={String(state.logs.length)} />
            <ListRow title="Vom Trainer bestätigt" right={String(confirmed)} />
            <ListRow title="Gold-Übungen" right={String(golds)} />
            <ListRow title="Abzeichen" right={`${earned} von ${list.length}`} />
            <ListRow title="Level" right={`${lvl.level} · ${xp.toLocaleString('de-DE')} XP`} />
          </ListCard>
          <ListCard>
            <ListRow first title="Wie andere mich bewerten" onPress={() => router.push('/bewertungen')} />
            <ListRow title="Verlauf" sub={`${state.logs.length + state.diary.length} Einträge`} onPress={() => router.push('/verlauf')} />
            <ListRow title="Rangliste" onPress={() => router.push('/rangliste')} />
          </ListCard>
        </>
      )}

      {tab === 'profil' && (
      <Columns
        left={
          <>
      {rating ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Karte und QR-Code öffnen" onPress={() => router.push('/karte')}>
          <PlayerCard
            data={{
              nickname: profile.nickname,
              position: profile.position,
              club: team?.clubName ?? null,
              team: team?.teamName ?? null,
              jersey: team?.jerseyNumber ?? null,
              overall: rating.overall,
              attributes: rating.attributes,
              go4proId: rating.go4proId,
        cardStyle: players.find((pl) => pl.id === profile.id)?.cardStyle,
            }}
          />
        </Pressable>
      ) : (
        <Card>
          <T color="textSecondary">Lade deine Karte …</T>
        </Card>
      )}
      {rating && <TierLine overall={rating.overall} best={rating.bestTier} />}

      <LinkRow label="🃏 Meine Karte ansehen" onPress={() => router.push('/karte')} highlight />
      <LinkRow label="⭐ Wie andere mich bewerten" onPress={() => router.push('/bewertungen')} />
      <LinkRow label="🎁 Meine Punkte" hint={undefined} onPress={() => router.push('/punkte')} />

      <FamilyNotes playerId={profile.id} />
      {kidAccount && <SafetyCard kid={new Date().getFullYear() - profile.birthYear < 12} />}

      <More title="Mehr: Abzeichen, Tagebuch …">
        <SectionTitle right={<T color="textSecondary">{earned} von {list.length}</T>}>Abzeichen</SectionTitle>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {list.map((b) => (
            <Card
              key={b.id}
              style={{
                width: '31%',
                minWidth: 96,
                flexGrow: 1,
                alignItems: 'center',
                borderColor: b.earned ? theme.primary : theme.border,
                borderStyle: b.earned ? 'solid' : 'dashed',
                backgroundColor: b.earned ? theme.backgroundElement : 'transparent',
              }}>
              <T size={26} style={{ opacity: b.earned ? 1 : 0.35 }}>
                {b.emoji}
              </T>
              <T size={13} weight="700" style={{ textAlign: 'center' }}>
                {b.title}
              </T>
              <T size={11} color="textSecondary" style={{ textAlign: 'center' }}>
                {b.description}
              </T>
            </Card>
          ))}
        </View>
        <LinkRow label="Tagebuch" hint={`${state.diary.length} Einträge`} onPress={() => router.push('/tagebuch')} />
        <LinkRow label="Verlauf" hint={`${state.logs.length + state.diary.length} Einträge`} onPress={() => router.push('/verlauf')} />
        <LinkRow label="Challenges" onPress={() => router.push('/challenges')} />
        <LinkRow label="Rangliste" onPress={() => router.push('/rangliste')} />
        <LinkRow label="Meine Seite" hint="ab 300 Punkten" onPress={() => router.push('/seite')} />
        <HighlightVideos playerId={profile.id} />
        <PushCard />
        {!kidAccount && <LinkRow label="Sponsoring-Börse" onPress={() => router.push('/sponsoring')} />}
        <LinkRow label={premium ? 'Premium aktiv' : 'Premium für Eltern'} hint={premium ? 'alle Funktionen' : '20 € / Jahr'} onPress={() => router.push('/premium')} />
        <T size={12} color="textSecondary">
          Level {lvl.level} · {xp.toLocaleString('de-DE')} XP · {golds}× Gold · {confirmed} vom Trainer bestätigt
        </T>
      </More>

          </>
        }
        right={
          <>
      <More title="⚙ Einstellungen & Abmelden">
      <Row style={{ gap: 16 }}>
        <AvatarPicker uri={players.find((p) => p.id === profile.id)?.avatar} name={profile.nickname} size={76} onSave={(d) => setPlayerAvatar(profile.id, d)} ring={rating ? TIER_STYLE[tierFor(rating.overall).id].edge : undefined} />
        <View style={{ flex: 1 }}>
          <H size={34} numberOfLines={1}>
            {profile.nickname}
          </H>
          <T size={13} color="textSecondary">
            Tipp auf dein Bild, um es zu ändern.
          </T>
        </View>
      </Row>
      {profile.managedByGuardian && (
        <Card style={{ gap: 10, borderColor: profile.hasOwnAccess ? 'transparent' : theme.primary }}>
          <T weight="700">Eigener Zugang für {profile.nickname}</T>
          {profile.hasOwnAccess ? (
            <T size={13} color="textSecondary">
              {profile.nickname} hat ein eigenes Login, trägt Training selbst ein und kann andere bewerten. Du behältst den Überblick
              und entscheidest über die Veröffentlichung.
            </T>
          ) : (
            <>
              <T size={13} color="textSecondary">
                Damit {profile.nickname} sich selbst trackt und andere bewertet: E-Mail-Adresse deines Kindes eintragen. Es bekommt eine
                Einladung, meldet sich an und bestätigt. Deine Zustimmung gibst du mit dieser Einladung.
              </T>
              <InviteBox kind="player_access" targetId={profile.id} label={`Zugang für ${profile.nickname} einrichten`} compact />
            </>
          )}
        </Card>
      )}
      <Card>
        {profile.isMe && profile.hasGuardian && new Date().getFullYear() - profile.birthYear < 17 ? (
          <T size={13} color="textSecondary">
            Ob du in Ranglisten und der Spielersuche erscheinst, entscheiden deine Eltern.
          </T>
        ) : (
          <Checkbox
            checked={profile.publicConsent}
            onChange={toggleConsent}
            label="Veröffentlichung erlauben: ab der C-Jugend in Ranglisten und der Spielersuche (Spitzname, Jahrgang, Verein, freigegebene Leistungen, nur mit Premium), Profilbild für gegnerische Teams, Gesuch in der Sponsoring-Börse."
          />
        )}
        {profile.isMe && profile.hasGuardian && new Date().getFullYear() - profile.birthYear < 17 ? (
          <T size={13} color="textSecondary">
            Ob du eine öffentliche Webseite haben darfst, entscheiden deine Eltern. Veröffentlichen tun sie sie auch.
          </T>
        ) : (
          <Checkbox
            checked={profile.landingConsent}
            onChange={async (v) => {
              try {
                await setLandingConsent(profile.id, v);
              } catch (e) {
                setError(errorText(e));
              }
            }}
            label="Öffentliche Webseite erlauben (/p/…, ohne Anmeldung abrufbar): Spitzname (unter U14 nur Anfangsbuchstabe), Profilbild, Werte, Bewertungsschnitt, eigene Texte und Video-Link. Kinder mit eigenem Zugang können sie vorbereiten, veröffentlicht wird sie von den Eltern."
          />
        )}
        {!!error && (
          <T size={13} style={{ color: theme.danger }}>
            {error}
          </T>
        )}
        <T size={12} color="textSecondary">
          {confirmedXp(state)} Ranglisten-XP · Spieler-Code {profile.code}
        </T>
      </Card>
      {appMode !== 'spieler' && !profile.isMe && (
        <LinkRow label={players.length > 1 ? `Kinder (${players.length}) · weiteres anlegen` : 'Weiteres Kind anlegen'} onPress={() => router.push({ pathname: '/onboarding', params: { rolle: 'eltern' } })} />
      )}
      {!kidAccount && <LinkRow label="Rolle ändern" hint={appMode === 'spieler' ? 'Spieler*in' : appMode === 'trainer' ? 'Trainer*in' : appMode === 'admin' ? 'Admin' : 'Elternteil'} onPress={() => router.push('/rolle')}  />}
      {!kidAccount && <LinkRow label="Trainer-Bereich" hint={isStaff ? 'Freigaben & Teams' : undefined} onPress={() => router.push('/trainer')} />}
      {hasAny && (
        <LinkRow
          label="Verwaltung"
          hint={scope?.pending ? `${scope.pending} offene Anfragen` : scope?.super ? 'Super-Admin' : 'Verband & Kreis'}
          onPress={() => router.push('/verwaltung')}
          highlight={!!scope?.pending}
        />
      )}
      {isAdmin && <LinkRow label="Admin-Bereich" hint="Zahlungen, Lizenzen, Werbung" onPress={() => router.push('/admin')} />}
      <Card>
        <T size={13} color="textSecondary">
          Angemeldet als {session?.user.email}.{kidAccount ? '' : ' Einträge werden nie gelöscht. Auf Wunsch anonymisieren wir ein Profil vollständig (DSGVO).'}
        </T>
        <Button title="Abmelden" variant="danger" onPress={() => signOut()} />
      </Card>
      </More>
          </>
        }
      />
      )}
    </Screen>
  );
}

const MEDAL: Record<string, string> = { weiss: '⚪', bronze: '🥉', silber: '🥈', gold: '🥇', platin: '⚫', diamant: '💎' };

/** Stufe in einem Satz: wo du stehst, was bis zur nächsten fehlt */
function TierLine({ overall, best }: { overall: number; best?: Tier | null }) {
  const now = shownTier(overall, best);
  const next = nextTier(overall, best);
  return (
    <Card style={{ gap: 10 }}>
      <T size={18} weight="800">
        {MEDAL[now.id] ?? '🏅'} Du bist {now.label}
      </T>
      {next ? (
        <>
          <Progress value={next.progress} height={12} />
          <T size={14} color="textSecondary">
            Noch {next.missing} {next.missing === 1 ? 'Punkt' : 'Punkte'} bis {next.tier.label}. Trainieren hilft!
          </T>
        </>
      ) : (
        <T size={14} color="textSecondary">
          Höchste Stufe erreicht – stark!
        </T>
      )}
    </Card>
  );
}
