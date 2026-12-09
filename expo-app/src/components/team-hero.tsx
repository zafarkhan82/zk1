import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import { MatchHero } from '@/components/clean';
import { supabase } from '@/lib/supabase';

interface Match {
  match_id: string;
  kickoff: string;
  opponent: string;
  is_home: boolean;
  goals_for: number | null;
  goals_against: number | null;
}

const DAY = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

/** Große Spiel-Karte für ein Team: letztes Ergebnis (bis 10 Tage alt), sonst nächstes Spiel */
export function TeamHero({
  teamId,
  club,
  team,
  rateOpen,
  onRate = () => router.push({ pathname: '/bewerten', params: { als: 'trainer' } }),
  rateLabel = 'Jetzt bewerten',
}: {
  teamId: string;
  club: string;
  team: string;
  rateOpen: number;
  onRate?: () => void;
  rateLabel?: string;
}) {
  const [matches, setMatches] = useState<Match[] | null>(null);
  useEffect(() => {
    setMatches(null);
    supabase.rpc('team_schedule', { p_team: teamId }).then(({ data }) => setMatches((data as Match[]) ?? []));
  }, [teamId]);
  if (!matches || matches.length === 0) return null;

  const now = Date.now();
  const last = matches
    .filter((m) => new Date(m.kickoff).getTime() < now && m.goals_for !== null && now - new Date(m.kickoff).getTime() < 10 * 86400000)
    .sort((a, b) => +new Date(b.kickoff) - +new Date(a.kickoff))[0];
  const next = matches.filter((m) => new Date(m.kickoff).getTime() >= now).sort((a, b) => +new Date(a.kickoff) - +new Date(b.kickoff))[0];
  const own = `${club} ${team}`;

  if (last) {
    const d = new Date(last.kickoff);
    return (
      <MatchHero
        kicker={`Letztes Spiel · ${DAY[d.getDay()]}`}
        home={last.is_home ? own : last.opponent}
        away={last.is_home ? last.opponent : own}
        score={last.is_home ? [last.goals_for!, last.goals_against!] : [last.goals_against!, last.goals_for!]}
        caption={`vs. ${last.opponent}`}
        action={
          rateOpen > 0
            ? { label: rateLabel, onPress: onRate }
            : { label: 'Termine', onPress: () => router.push('/termine') }
        }
      />
    );
  }
  if (next) {
    const d = new Date(next.kickoff);
    const days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000);
    const when = days === 0 ? 'Heute' : days === 1 ? 'Morgen' : DAY[d.getDay()];
    return (
      <MatchHero
        kicker={`Nächstes Spiel · ${when}`}
        home={next.is_home ? own : next.opponent}
        away={next.is_home ? next.opponent : own}
        center={d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}
        caption={`${next.is_home ? 'vs.' : 'bei'} ${next.opponent}`}
        action={{ label: 'Zusagen ansehen', onPress: () => router.push('/termine') }}
      />
    );
  }
  return null;
}
