import { router } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { AdCard, NewsPreview, TeamFeed } from '@/components/home-cards';
import { Icon } from '@/components/icons';
import {
  MatchCenterCard,
  StatsCard,
  TeamWeekCard,
  TrainingStatusCard,
} from '@/components/overview';
import { FirstRun } from '@/components/first-run';
import { OpenFeedbackCard } from '@/components/feedback-card';
import { HomeTopBar } from '@/components/home-hero';
import { TierUp } from '@/components/badges';
import { FamilyNotes } from '@/components/family-notes';
import { NextEvents } from '@/components/next-event';
import { WeakTips } from '@/components/weak-tips';
import { PushCard } from '@/components/push-card';
import { RatingHero } from '@/components/rating-hero';
import { QuickTiles, SectionHead, WeekTasks, type WeekTask } from '@/components/clean';
import { TeamHero } from '@/components/team-hero';
import { Card, Chip, H, Label, More, Num, Progress, Row, Screen, T } from '@/components/ui';
import { Font } from '@/constants/theme';
import { DAILY_TIPS } from '@/data/exercises';
import { useTheme } from '@/hooks/use-theme';
import { groupIndex } from '@/lib/age';
import { challengeProgress, dayKey, weeklyChallenges } from '@/lib/game';
import {
  useHomeAd,
  useMatchCenter,
  useNews,
  useRatingHistory,
  useTeamFeed,
  useTeamWeek,
} from '@/lib/home';
import { shownTier, usePlayerRating } from '@/lib/rating';
import { todayMission } from '@/lib/mission';
import { useStore } from '@/lib/store';
import { useRatingInbox } from '@/lib/ratings';
import { useEvents } from '@/lib/termine';
import { parentTasks, rsvpTask, useParentAsks } from '@/lib/week-tasks';


const WELLBEING = [
  { emoji: '💧', text: 'Genug trinken – vor, während und nach dem Training.' },
  { emoji: '😴', text: '9 bis 10 Stunden Schlaf machen dich schneller und konzentrierter.' },
  { emoji: '🤝', text: 'Fair Play: Gib nach dem Spiel allen die Hand – auch wenn ihr verloren habt.' },
];

export default function Heute() {
  const { state, group, premium, teams, players, selectPlayer, displayName } = useStore();
  const theme = useTheme();
  const profile = state.profile!;
  // Elternkonto: das Kind wird verwaltet, nicht selbst bedient
  const parent = !profile.isMe;
  const team = teams.find((t) => t.status === 'approved');

  const rating = usePlayerRating(profile.id, state.logs.length);
  const matches = useMatchCenter(profile.id);
  const teamWeek = useTeamWeek(team?.teamId);
  const history = useRatingHistory(profile.id, 12);
  const { items: news } = useNews(profile.id, 5);
  const feed = useTeamFeed(team?.teamId);
  const ad = useHomeAd(profile.id);
  const freshNews = news.filter((n) => Date.now() - new Date(n.publishedAt).getTime() < 3 * 86400000).length;

  const todayKey = dayKey(new Date());
  const { mission, level: missionLevel, target: missionTarget } = todayMission(state, group, premium);

  const toConfirm = state.logs.filter((l) => !l.playerConfirmed && l.status === 'pending');
  const challenges = weeklyChallenges();
  const tips = DAILY_TIPS.filter(
    (t) => (!t.minGroup || groupIndex(t.minGroup) <= groupIndex(group)) && (!t.maxGroup || groupIndex(group) <= groupIndex(t.maxGroup)),
  );
  const tip = tips[Number(todayKey.replace(/-/g, '')) % tips.length];
  const tier = rating ? shownTier(rating.overall, rating.bestTier) : null;
  const inbox = useRatingInbox(parent ? null : profile.id, !parent);
  const events = useEvents(profile.id);
  const asks = useParentAsks(profile.id, parent);
  const trainedToday = state.logs.some((l) => dayKey(new Date(l.date)) === todayKey);
  const rateTotal = inbox.items.reduce((n, e) => n + e.targets.length, 0);
  const rsvp = rsvpTask(events.items, parent ? profile.nickname : '');
  const tasks: WeekTask[] = parent
    ? parentTasks({ name: profile.nickname, fees: asks.fees, asks: asks.asks, toConfirm: toConfirm.length, events: events.items })
    : [
        { kicker: `${mission.minutes} Minuten · ${mission.title}`, title: trainedToday ? 'Heute trainiert' : 'Übung für heute', progress: trainedToday ? 1 : 0, onPress: () => router.push({ pathname: '/uebung/[id]', params: { id: mission.id } }) },
        ...(rateTotal > 0 ? [{ kicker: inbox.open > 0 ? `${inbox.open} von ${rateTotal} offen` : 'Alle bewertet', title: 'Mitspieler bewerten', progress: (rateTotal - inbox.open) / rateTotal, onPress: () => router.push('/bewerten') }] : []),
        ...(toConfirm.length > 0 ? [{ kicker: 'Vom Trainer eingetragen', title: 'Ergebnis bestätigen', progress: 0, onPress: () => router.push('/tagebuch') }] : []),
        ...(rsvp ? [rsvp] : []),
      ];


  return (
    <Screen wide>
      <HomeTopBar
        right={
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={freshNews ? `${freshNews} neue Nachrichten` : 'Nachrichten'}
            onPress={() => router.push('/nachrichten')}
            style={{ width: 40, height: 40, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.backgroundElement }}>
            <Icon.Bell size={20} color={theme.text} />
            {freshNews > 0 && (
              <View style={{ position: 'absolute', top: 4, right: 4, minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 3, backgroundColor: theme.primary, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: theme.primaryText, fontFamily: Font.black, fontSize: 10 }}>{freshNews}</Text>
              </View>
            )}
          </Pressable>
        }
      />

      {players.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {players.map((p) => (
            <Chip key={p.id} label={p.nickname} selected={p.id === profile.id} onPress={() => selectPlayer(p.id)} />
          ))}
        </ScrollView>
      )}

      {parent ? (
        <View style={{ gap: 4 }}>
          <H size={36}>Hallo{displayName ? ` ${displayName.split(' ')[0]}` : ''}!</H>
          <T size={16} color="textSecondary">
            Das steht bei {profile.nickname} an.
          </T>
        </View>
      ) : (
        <>
        <H size={36}>Hallo {profile.nickname}!</H>
        <FirstRun
          id="spieler"
          title="So funktioniert's"
          steps={['Trainiere jeden Tag ein bisschen – tipp auf „Übung für heute“.', 'Nach Training und Spiel sagst du, wer gut war.', 'Dafür bekommst du Punkte.']}
          action="Los geht’s"
          onAction={() => router.push({ pathname: '/uebung/[id]', params: { id: mission.id } })}
        />
        </>
      )}

      <OpenFeedbackCard playerId={profile.id} />
      {team && (
        <TeamHero
          teamId={team.teamId}
          club={team.clubName}
          team={team.teamName}
          rateOpen={parent ? 0 : inbox.open}
          onRate={() => router.push('/bewerten')}
          rateLabel="Mitspieler bewerten"
        />
      )}
      {!team && (
        <Card onPress={() => router.navigate('/team')} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Icon.Shield color={theme.primary} />
          <View style={{ flex: 1 }}>
            <T weight="800">{parent ? `${profile.nickname} einem Team zuordnen` : 'Tritt deinem Team bei'}</T>
            <T size={13} color="textSecondary">
              {parent ? 'Den Team-Code bekommst du vom Trainer.' : 'Frag deinen Trainer nach dem Team-Code.'}
            </T>
          </View>
          <Icon.Chevron color={theme.textSecondary} />
        </Card>
      )}

      <QuickTiles
        items={
          parent
            ? [
                { title: 'Termine', sub: 'Zusagen & Fahrten', onPress: () => router.navigate('/termine') },
                { title: `Karte von ${profile.nickname}`, sub: rating && tier ? `${tier.label} · ${rating.overall}` : 'Ansehen', onPress: () => router.navigate('/profil') },
                { title: 'Punkte', sub: 'Gutscheine', onPress: () => router.push('/punkte') },
                { title: 'Team', sub: team?.teamName ?? 'Beitreten', onPress: () => router.navigate('/team') },
              ]
            : [
                { title: 'Bewerten', sub: inbox.open > 0 ? `${inbox.open} offen` : 'Alles erledigt', onPress: () => router.push('/bewerten') },
                { title: 'Meine Karte', sub: rating && tier ? `${tier.label} · ${rating.overall}` : 'Ansehen', onPress: () => router.push('/karte') },
                { title: 'Training', sub: 'Alle Übungen', onPress: () => router.navigate('/training') },
                { title: 'Punkte', sub: 'Gutscheine', onPress: () => router.push('/punkte') },
              ]
        }
      />

      {tasks.length > 0 ? (
        <WeekTasks tasks={tasks} />
      ) : (
        <>
          <SectionHead title="Diese Woche" right="Alles erledigt" />
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Icon.Check color={theme.accentText} />
            <T weight="700" style={{ flex: 1 }}>
              Gerade ist nichts zu tun.
            </T>
          </Card>
        </>
      )}

      {team && <NextEvents playerId={profile.id} count={parent ? 2 : 1} title={parent ? `Termine von ${profile.nickname}` : 'Nächster Termin'} />}
      {parent && <FamilyNotes playerId={profile.id} />}

      <Card style={{ backgroundColor: theme.primarySoft, gap: 4 }}>
        <T size={14} weight="700" color="accentText">
          Tipp des Tages
        </T>
        <T size={15}>{tip.text}</T>
      </Card>

      <TierUp playerId={profile.id} tier={tier?.id ?? null} nickname={profile.nickname} />

      <More title="Mehr: Spiele, Challenges, News …">
        {parent && (
          <Card onPress={() => router.push({ pathname: '/uebung/[id]', params: { id: mission.id } })} style={{ gap: 4 }}>
            <T weight="800">⚽ Übung für heute: {mission.title}</T>
            <T size={13} color="textSecondary">
              {mission.minutes} Minuten · {missionTarget}
            </T>
          </Card>
        )}
        <RatingHero playerId={profile.id} />
        <MatchCenterCard data={matches} teamName={team?.teamName ?? matches?.team ?? 'Dein Team'} />
        <TeamWeekCard data={teamWeek} />
        <NewsPreview items={news} />
        {rating && <WeakTips attributes={rating.attributes as Record<string, number>} group={group} isGk={profile.position === 'Tor'} goldIds={state.logs.filter((l) => l.level === 'gold' && l.achieved).map((l) => l.exerciseId)} />}
        <TrainingStatusCard state={state} mission={{ id: mission.id, title: mission.title, level: missionLevel, target: missionTarget }} />
        <StatsCard state={state} history={history} />
        <Pressable onPress={() => router.push('/challenges')} accessibilityRole="button">
          <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
            <H size={24}>Challenges der Woche</H>
            <Icon.Chevron color={theme.textSecondary} />
          </Row>
        </Pressable>
        {challenges.map((c) => {
          const p = challengeProgress(state, c);
          const claimed = state.claimed.some((k) => k.endsWith(`:${c.id}`));
          return (
            <Card key={c.id} onPress={() => router.push('/challenges')} style={{ gap: 10 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T weight="700" style={{ flex: 1 }}>
                  {c.title}
                </T>
                <Num size={18} color={claimed ? 'textSecondary' : 'primary'}>
                  {claimed ? '✓' : `+${c.xp}`}
                </Num>
              </Row>
              <Progress value={p / c.target} height={8} />
            </Card>
          );
        })}
        <TeamFeed items={feed} />
        <Card style={{ gap: 10 }}>
          <Label>Gut für dich</Label>
          {WELLBEING.map((w) => (
            <Row key={w.text} style={{ gap: 12 }}>
              <Text style={{ fontSize: 20 }}>{w.emoji}</Text>
              <T size={14} style={{ flex: 1 }}>
                {w.text}
              </T>
            </Row>
          ))}
        </Card>
        <PushCard compact />
      </More>
      {ad && <AdCard ad={ad} />}
    </Screen>
  );
}
