import { useCallback, useEffect, useRef, useState } from 'react';

import { notify } from '@/lib/push';
import { supabase } from '@/lib/supabase';

/* eslint-disable @typescript-eslint/no-explicit-any */

export type Category = 'technik' | 'spielverstaendnis' | 'athletik' | 'einsatz' | 'fairplay' | 'teamgeist';
export type RaterRole = 'trainer' | 'mitspieler' | 'gegner';
export type EncounterKind = 'einzelaktion' | 'training' | 'spiel' | 'turnier';

export const CATEGORY: Record<Category, { label: string; hint: string }> = {
  technik: { label: 'Technik', hint: 'Ballannahme, Passen, Dribbeln, Schuss' },
  spielverstaendnis: { label: 'Spielverständnis', hint: 'Freilaufen, Entscheidungen, Übersicht' },
  athletik: { label: 'Athletik', hint: 'Tempo, Ausdauer, Zweikampf' },
  einsatz: { label: 'Einsatz', hint: 'Laufbereitschaft, Wille, nie aufgeben' },
  fairplay: { label: 'Fair Play', hint: 'Respekt vor allen auf und neben dem Platz' },
  teamgeist: { label: 'Teamgeist', hint: 'Hilft anderen, feuert an, spielt ab' },
};
export const CATEGORY_ORDER: Category[] = ['technik', 'spielverstaendnis', 'athletik', 'einsatz', 'fairplay', 'teamgeist'];

export const KIND: Record<EncounterKind, { label: string; emoji: string }> = {
  einzelaktion: { label: 'Einzelaktion', emoji: '🎯' },
  training: { label: 'Training', emoji: '⚽' },
  spiel: { label: 'Spiel', emoji: '🏟️' },
  turnier: { label: 'Turnier', emoji: '🏆' },
};

export const ROLE: Record<RaterRole, string> = { trainer: 'Trainer*in', mitspieler: 'Mitspieler*in', gegner: 'Gegner*in' };

export interface InboxTarget {
  player_id: string;
  nickname: string;
  avatar: string | null;
  jersey: number | null;
  role: RaterRole;
  categories: Category[];
  done: boolean;
  /** unter 12 Jahre: nur freundliche Bewertungen */
  kid?: boolean;
}
export interface InboxEncounter {
  id: string;
  kind: EncounterKind;
  title: string;
  date: string;
  team: string | null;
  opponent: string | null;
  open_until: string;
  targets: InboxTarget[];
  my_team?: string | null;
  team_total?: number;
  team_rated?: number;
  team_goal?: boolean;
  team_missing?: string[];
}

export interface ReceivedItem {
  id: string;
  at: string;
  role: RaterRole;
  avg: number;
  reported: boolean;
  scores: Partial<Record<Category, number>>;
  rater: string | null;
  rater_avatar: string | null;
  via_parent?: boolean;
  encounter: { kind: EncounterKind; title: string; date: string };
}
export interface ReceivedSummary {
  count: number;
  avg: number | null;
  week: number;
  trainer: number | null;
  mitspieler: number | null;
  gegner: number | null;
  technik: number | null;
  spielverstaendnis: number | null;
  athletik: number | null;
  einsatz: number | null;
  fairplay: number | null;
  teamgeist: number | null;
}

/** Offene Begegnungen zum Bewerten: als Spieler*in (playerId) oder als Trainer*in (null) */
export function useRatingInbox(playerId: string | null, enabled = true) {
  const [items, setItems] = useState<InboxEncounter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const cur = useRef<string | null>(null);
  const load = useCallback(async () => {
    if (!enabled) return setLoading(false);
    const key = playerId ?? 'trainer';
    if (cur.current !== key) setItems([]);
    cur.current = key;
    const { data, error } = await supabase.rpc('rating_inbox', { p_player: playerId });
    if (cur.current !== key) return; // inzwischen anderes Kind gewählt
    setError(error ? error.message : '');
    // Nach Spielen ersetzt „Feedback nach dem Spiel“ das Bewerten für Spieler*innen – Trainings bleiben
    const list = (data as InboxEncounter[]) ?? [];
    setItems(playerId ? list.filter((e) => e.kind !== 'spiel' && e.kind !== 'turnier') : list);
    setLoading(false);
  }, [playerId, enabled]);
  useEffect(() => {
    load();
  }, [load]);
  const open = items.reduce((n, e) => n + e.targets.filter((t) => !t.done).length, 0);
  return { items, loading, error, reload: load, open };
}

export async function submitRating(
  encounterId: string,
  ratedId: string,
  raterPlayerId: string | null,
  scores: Partial<Record<Category, number>>,
  praise: string | null = null,
  tip: string | null = null,
) {
  const { data, error } = await supabase.rpc('submit_rating', {
    p_encounter: encounterId,
    p_rated: ratedId,
    p_rater_player: raterPlayerId,
    p_scores: scores,
    p_praise: praise,
    p_tip: tip,
  });
  if (error) throw error;
  const r = data as { id: string; points: number; team_bonus?: number };
  notify('rating', r.id);
  return r;
}

/**
 * Erhaltene Bewertungen – live: neue Bewertungen kommen per Realtime sofort an.
 * onNew wird bei jeder neuen Bewertung aufgerufen (z. B. für einen Hinweis).
 */
export function useReceivedRatings(playerId: string | undefined, onNew?: () => void) {
  const [items, setItems] = useState<ReceivedItem[]>([]);
  const [summary, setSummary] = useState<ReceivedSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const cb = useRef(onNew);
  cb.current = onNew;

  const cur = useRef<string | undefined>(undefined);
  const load = useCallback(async () => {
    if (!playerId) return;
    if (cur.current !== playerId) {
      setItems([]);
      setSummary(null);
      setLoading(true);
    }
    cur.current = playerId;
    const { data } = await supabase.rpc('received_ratings', { p_player: playerId, p_limit: 60 });
    if (cur.current !== playerId) return;
    const d = (data as any) ?? {};
    setItems(d.items ?? []);
    setSummary(d.summary ?? null);
    setLoading(false);
  }, [playerId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!playerId) return;
    const ch = supabase
      .channel(`ratings-${playerId}-${Math.random().toString(36).slice(2, 8)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ratings', filter: `rated_player_id=eq.${playerId}` }, (p) => {
        load();
        setTick((t) => t + 1);
        if (p.eventType === 'INSERT') cb.current?.();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [playerId, load]);

  return { items, summary, loading, reload: load, tick };
}

export interface GivenItem {
  id: string;
  can_retract?: boolean;
  at: string;
  role: RaterRole;
  avg: number;
  rated: string;
  rated_avatar: string | null;
  encounter: string;
  kind: EncounterKind;
}
export function useGivenRatings(playerId: string | null, refreshKey?: unknown) {
  const [items, setItems] = useState<GivenItem[]>([]);
  useEffect(() => {
    let alive = true;
    supabase.rpc('given_ratings', { p_player: playerId }).then(({ data }) => alive && setItems((data as GivenItem[]) ?? []));
    return () => {
      alive = false;
    };
  }, [playerId, refreshKey]);
  return items;
}

export interface PointsInfo {
  balance: number;
  earned: number;
  /** Punkte, die in den nächsten 30 Tagen verfallen (12 Monate nach dem Sammeln) */
  expiring_soon?: number;
  /** Kind unter 16 mit eigenem Zugang: Einlösen braucht die Freigabe der Eltern */
  needs_parent_ok?: boolean;
  history: { amount: number; reason: string; at: string }[];
}
export function usePoints(playerId: string | null, refreshKey?: unknown) {
  const [info, setInfo] = useState<PointsInfo | null>(null);
  const cur = useRef<string | null>(null);
  const load = useCallback(async () => {
    const key = playerId ?? 'me';
    if (cur.current !== key) setInfo(null);
    cur.current = key;
    const { data } = await supabase.rpc('my_points', { p_player: playerId });
    if (cur.current !== key) return;
    setInfo((data as PointsInfo) ?? { balance: 0, earned: 0, history: [] });
  }, [playerId]);
  useEffect(() => {
    load();
  }, [load, refreshKey]);
  return { info, reload: load };
}

/** Stufen für Punkte: was man ab wie vielen gesammelten Punkten freischaltet */
export const POINT_LEVELS = [
  { min: 0, label: 'Starter' },
  { min: 100, label: 'Scout' },
  { min: 300, label: 'Profi-Scout', unlock: 'Eigene Seite' },
  { min: 1000, label: 'Chef-Scout' },
  { min: 3000, label: 'Legende' },
];
export function pointLevel(earned: number) {
  let cur = POINT_LEVELS[0];
  for (const l of POINT_LEVELS) if (earned >= l.min) cur = l;
  const next = POINT_LEVELS.find((l) => l.min > earned) ?? null;
  return { cur, next };
}

export const stars = (n: number | null | undefined) => (n == null ? '–' : n.toFixed(1).replace('.', ','));

export function timeAgo(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'gerade eben';
  if (s < 3600) return `vor ${Math.floor(s / 60)} Min.`;
  if (s < 86400) return `vor ${Math.floor(s / 3600)} Std.`;
  const d = Math.floor(s / 86400);
  return d === 1 ? 'gestern' : `vor ${d} Tagen`;
}

export interface Phrase {
  code: string;
  text: string;
}
/** Lob- und Tipp-Sätze (unter 12 automatisch kindgerecht formuliert) */
export async function feedbackOptions(ratedId: string) {
  const { data } = await supabase.rpc('feedback_options', { p_rated: ratedId });
  return (data as { kid: boolean; lob: Phrase[]; tipp: Phrase[] } | null) ?? { kid: false, lob: [], tipp: [] };
}

/** Schnell-Bewerten: Gesichter 1–6. Unter 12 nur die freundlichen (3–6). */
export const FACES = [
  { v: 1, emoji: '😕', label: 'schwach' },
  { v: 2, emoji: '😐', label: 'geht so' },
  { v: 3, emoji: '🙂', label: 'okay' },
  { v: 4, emoji: '😀', label: 'gut' },
  { v: 5, emoji: '🤩', label: 'super' },
  { v: 6, emoji: '🌟', label: 'überragend' },
];
