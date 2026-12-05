import { useCallback, useEffect, useRef, useState } from 'react';

import { supabase } from '@/lib/supabase';

export type EventKind = 'training' | 'spiel' | 'turnier' | 'sonstiges';
export type Answer = 'zugesagt' | 'abgesagt' | 'vielleicht';

export const EVENT_KIND: Record<EventKind, { label: string; emoji: string }> = {
  training: { label: 'Training', emoji: '⚽' },
  spiel: { label: 'Spiel', emoji: '🏟️' },
  turnier: { label: 'Turnier', emoji: '🏆' },
  sonstiges: { label: 'Termin', emoji: '📅' },
};

export interface EventItem {
  id: string;
  team_id: string;
  team: string;
  kind: EventKind;
  title: string;
  starts_at: string;
  ends_at: string | null;
  meet_at: string | null;
  location: string | null;
  address: string | null;
  cancelled: boolean;
  my_status: Answer | null;
  yes: number;
  no: number;
  members: number;
  rides: number;
  has_plan: boolean;
}

/** Termine für eine*n Spieler*in (Familie) oder alle Teams (Trainer*in: playerId null) */
export function useEvents(playerId: string | null, enabled = true) {
  const [items, setItems] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const cur = useRef<string | null>(null);
  const load = useCallback(async () => {
    if (!enabled) return setLoading(false);
    const key = playerId ?? 'staff';
    cur.current = key;
    const { data } = await supabase.rpc('my_events', { p_player: playerId });
    if (cur.current !== key) return;
    setItems((data as EventItem[]) ?? []);
    setLoading(false);
  }, [playerId, enabled]);
  useEffect(() => {
    load();
  }, [load]);
  return { items, loading, reload: load };
}

export async function respond(eventId: string, playerId: string, status: Answer) {
  const { error } = await supabase.rpc('respond_event', { p_event: eventId, p_player: playerId, p_status: status, p_note: null });
  if (error) throw error;
}

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
export function whenDe(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const days = Math.round((new Date(d.toDateString()).getTime() - new Date(today.toDateString()).getTime()) / 86400000);
  const day = days === 0 ? 'Heute' : days === 1 ? 'Morgen' : days === -1 ? 'Gestern' : `${WD[d.getDay()]}, ${d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })}`;
  return `${day} · ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr`;
}
export const timeDe = (iso: string) => new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
export const euro = (cents: number) => (cents / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
export const mapsLink = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
