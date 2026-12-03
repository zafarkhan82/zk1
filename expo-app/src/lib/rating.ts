import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { supabase } from './supabase';
import type { Category } from './types';

export type Tier = 'weiss' | 'bronze' | 'silber' | 'gold' | 'platin' | 'diamant';

/** Feste Kartenstufen – gleichlautend mit rating_tier() in Migration 0016 */
export const TIERS: { id: Tier; label: string; min: number; max: number }[] = [
  { id: 'weiss', label: 'Weiß', min: 35, max: 44 },
  { id: 'bronze', label: 'Bronze', min: 45, max: 52 },
  { id: 'silber', label: 'Silber', min: 53, max: 60 },
  { id: 'gold', label: 'Gold', min: 61, max: 68 },
  { id: 'platin', label: 'Schwarz-Platin', min: 69, max: 74 },
  { id: 'diamant', label: 'Diamond-Blue', min: 75, max: 79 },
];

export function tierFor(overall: number): (typeof TIERS)[number] {
  return [...TIERS].reverse().find((t) => overall >= t.min) ?? TIERS[0];
}

/**
 * Angezeigte Stufe: Eine einmal erreichte Stufe bleibt (sie kann nicht fallen, nur steigen).
 * best = höchste je erreichte Stufe vom Server.
 */
export function shownTier(overall: number, best?: Tier | null): (typeof TIERS)[number] {
  const now = tierFor(overall);
  const b = best ? TIERS.find((t) => t.id === best) : undefined;
  return b && TIERS.indexOf(b) > TIERS.indexOf(now) ? b : now;
}

/** Nächste Stufe und wie viele Punkte bis dahin fehlen (null auf der höchsten Stufe) */
export function nextTier(overall: number, best?: Tier | null) {
  const cur = shownTier(overall, best);
  const i = TIERS.findIndex((t) => t.id === cur.id);
  const next = TIERS[i + 1];
  if (!next) return null;
  const progress = Math.max(0, Math.min(1, (overall - TIERS[i].min) / (next.min - TIERS[i].min)));
  return { tier: next, missing: Math.max(1, next.min - overall), progress };
}

export interface Rating {
  overall: number;
  overallWeekAgo: number | null;
  tier: Tier;
  attributes: Partial<Record<Category, number>>;
  components: { skill: number; activity: number; volume: number; rating: number | null; match: number | null };
  go4proId: string;
  ageGroup: string;
  /** höchste je erreichte Stufe (die angezeigte Stufe fällt nie) */
  bestTier: Tier | null;
  /** Werte vor 30 Tagen – „Nur du gegen dich“ */
  attributesMonthAgo: Partial<Record<Category, number>> | null;
}

/** Gesamtwertung 35–79 vom Server (gleiche Berechnung für alle, auch in Kader und QR-Karte) */
export function usePlayerRating(playerId: string | undefined, refreshKey?: unknown) {
  const [rating, setRating] = useState<Rating | null>(null);
  useEffect(() => {
    if (!playerId) return;
    let alive = true;
    supabase.rpc('player_rating', { p_player: playerId }).then(({ data }) => {
      if (!alive || !data) return;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const d = data as any;
      setRating({
        overall: d.overall,
        overallWeekAgo: d.overall_week_ago ?? null,
        tier: d.tier,
        attributes: d.attributes ?? {},
        components: d.components,
        go4proId: d.go4pro_id,
        ageGroup: d.age_group,
        bestTier: d.best_tier ?? null,
        attributesMonthAgo: d.attributes_month_ago ?? null,
      });
    });
    return () => {
      alive = false;
    };
  }, [playerId, refreshKey]);
  return rating;
}

const PUBLIC_BASE = 'https://zafarkhan82.github.io/zk1';

/** Link, den der QR-Code enthält: öffnet die Spielerkarte zur Go4Pro-ID */
export function playerLink(go4proId: string) {
  const base =
    Platform.OS === 'web' && typeof window !== 'undefined' && window.location.hostname !== 'zafarkhan82.github.io'
      ? `${window.location.origin}${window.location.pathname.startsWith('/zk1') ? '/zk1' : ''}`
      : PUBLIC_BASE;
  return `${base}/spieler/${encodeURIComponent(go4proId)}`;
}
