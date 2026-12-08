import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import type { WeekTask } from '@/components/clean';
import { supabase } from '@/lib/supabase';
import { euro, type EventItem } from '@/lib/termine';

interface Fee {
  id: string;
  title: string;
  cents: number;
  paid: boolean;
  parent_says_paid: boolean;
}

/** Offene Beiträge und Gutschein-Wünsche eines Kindes (für Eltern) */
export function useParentAsks(playerId: string, enabled: boolean) {
  const [fees, setFees] = useState<Fee[]>([]);
  const [asks, setAsks] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    Promise.all([supabase.rpc('my_fees', { p_player: playerId }), supabase.rpc('redemption_requests_for', { p_player: playerId })]).then(([f, r]) => {
      if (!live) return;
      setFees(((f.data as Fee[]) ?? []).filter((x) => !x.paid && !x.parent_says_paid));
      setAsks(((r.data as { status: string; is_parent: boolean }[]) ?? []).filter((q) => q.status === 'offen' && q.is_parent).length);
    });
    return () => {
      live = false;
    };
  }, [playerId, enabled]);
  return { fees, asks };
}

/** Zusagen der nächsten 7 Tage als Aufgabe (beantwortet / alle) */
export function rsvpTask(events: EventItem[], who: string): WeekTask | null {
  const soon = events.filter((e) => !e.cancelled && new Date(e.starts_at).getTime() - Date.now() < 7 * 86400000 && new Date(e.starts_at).getTime() > Date.now());
  if (!soon.length) return null;
  const answered = soon.filter((e) => e.my_status).length;
  return {
    kicker: answered === soon.length ? 'Alles beantwortet' : `${answered} von ${soon.length} beantwortet`,
    title: who ? `Zusagen für ${who}` : 'Termine zusagen',
    progress: answered / soon.length,
    onPress: () => router.push('/termine'),
  };
}

/** Aufgaben der Woche für Eltern */
export function parentTasks(o: { name: string; fees: Fee[]; asks: number; toConfirm: number; events: EventItem[] }): WeekTask[] {
  const t: WeekTask[] = [];
  for (const f of o.fees) t.push({ kicker: `${euro(f.cents)} · ${f.title}`, title: 'Beitrag bezahlen', progress: 0, onPress: () => router.push('/termine') });
  if (o.asks) t.push({ kicker: `${o.name} wünscht sich etwas`, title: o.asks === 1 ? 'Gutschein freigeben' : `${o.asks} Gutscheine freigeben`, progress: 0, onPress: () => router.push('/punkte') });
  if (o.toConfirm) t.push({ kicker: 'Vom Trainer eingetragen', title: o.toConfirm === 1 ? 'Ergebnis bestätigen' : `${o.toConfirm} Ergebnisse bestätigen`, progress: 0, onPress: () => router.push('/tagebuch') });
  const r = rsvpTask(o.events, o.name);
  if (r) t.push(r);
  return t;
}
