/**
 * Spiel-Feedback – Zugriff auf den Server. Alle Rechte prüft der Server (SECURITY DEFINER-Funktionen in 0044).
 */
import { useCallback, useEffect, useState } from 'react';

import type { FbCategory, FbDraft, FbMate } from '@/lib/feedback-logic';
import { payload } from '@/lib/feedback-logic';
import { errorText, supabase } from '@/lib/supabase';

export interface FbForm {
  request: { id: string; title: string; kickoff: string; deadline: string; open: boolean; show_praise: boolean; team: string };
  me: { player_id: string; nickname: string };
  mates: FbMate[];
  categories: FbCategory[];
  mine: { feeling: number; good: string[]; work: string[]; note: string | null; praise: { player_id: string; strengths: string[] }[] } | null;
}

/** Wer füllt aus: mit Login (Spieler-ID) oder mit persönlichem Link (Token) */
export type FbWho = { request: string; player: string; token?: undefined } | { token: string; request?: string; player?: undefined };

export function useFeedbackForm(who: FbWho | null) {
  const [form, setForm] = useState<FbForm | null>(null);
  const [error, setError] = useState('');
  const key = who ? `${who.request ?? ''}|${who.player ?? ''}|${who.token ?? ''}` : '';
  const load = useCallback(async () => {
    if (!who) return;
    setError('');
    const { data, error } = await supabase.rpc('feedback_form', {
      p_request: who.request ?? null,
      p_player: who.player ?? null,
      p_token: who.token ?? null,
    });
    if (error) setError(errorText(error));
    else setForm(data as FbForm);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => {
    load();
  }, [load]);
  return { form, error, reload: load };
}

export async function submitFeedback(form: FbForm, d: FbDraft, token?: string) {
  const { data, error } = await supabase.rpc('submit_match_feedback', {
    p_request: form.request.id,
    p_player: token ? null : form.me.player_id,
    p_token: token ?? null,
    ...payload(d),
  });
  if (error) throw new Error(errorText(error));
  return data as { id: string; first: boolean; points: number };
}

export interface FbPraise {
  code: string;
  n: number;
  label: string;
  icon: string;
}

export async function loadMyPraise(player: string, token?: string) {
  const { data } = await supabase.rpc('my_feedback_praise', { p_player: token ? null : player, p_token: token ?? null });
  return (data as FbPraise[]) ?? [];
}

export interface FbOpen {
  id: string;
  title: string;
  kickoff: string;
  deadline: string;
  done: boolean;
}

export function useOpenFeedback(player: string | null | undefined) {
  const [items, setItems] = useState<FbOpen[]>([]);
  useEffect(() => {
    if (!player) return;
    let live = true;
    supabase.rpc('my_open_feedback', { p_player: player }).then(({ data }) => live && setItems((data as FbOpen[]) ?? []));
    return () => {
      live = false;
    };
  }, [player]);
  return items;
}

/* ---------- Trainer ---------- */

export interface FbRequestRow {
  id: string;
  title: string;
  kickoff: string;
  deadline: string;
  open: boolean;
  squad: number;
  done: number;
  feeling: number | null;
}

export interface FbStatus {
  request: { id: string; team_id: string; title: string; kickoff: string; deadline: string; show_praise: boolean; retain_until: string; open: boolean; team: string };
  squad: { player_id: string; nickname: string; position: string | null; jersey: number | null; has_login: boolean; token: string; done: boolean; at: string | null }[];
  team_players: { player_id: string; nickname: string }[];
}

export interface FbReport {
  count: number;
  squad: number;
  feeling: number | null;
  feelings: Record<string, number>;
  strengths: { code: string; n: number }[];
  praise: { player_id: string; nickname: string; n: number; strengths: Record<string, number>; season_praise: number }[];
  notes: { nickname: string; note: string; feeling: number }[];
  self_good: Record<string, number>;
  self_work: Record<string, number>;
  categories: FbCategory[];
}

export interface FbSeason {
  nickname: string;
  games: { title: string; kickoff: string; feeling: number | null; note: string | null; praised: number; in_squad: boolean }[];
  from_team: Record<string, number>;
  self_good: Record<string, number>;
  self_work: Record<string, number>;
  categories: FbCategory[];
}

export interface FbOverviewRow {
  player_id: string;
  nickname: string;
  games: number;
  given: number;
  praised: number;
}

/** Kleiner Helfer: RPC laden, Fehler als Text */
export function useRpc<T>(fn: string, args: Record<string, unknown> | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const key = args ? JSON.stringify(args) : '';
  const load = useCallback(async () => {
    if (!args) return;
    const { data, error } = await supabase.rpc(fn, args);
    if (error) setError(errorText(error));
    else {
      setError('');
      setData(data as T);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fn, key]);
  useEffect(() => {
    load();
  }, [load]);
  return { data, error, reload: load };
}

/** Öffentliche Adresse der App (GitHub Pages unter /zk1 oder lokal) */
export function appUrl(path: string) {
  if (typeof window === 'undefined' || !window.location) return `https://zafarkhan82.github.io/zk1${path}`;
  const base = window.location.pathname.startsWith('/zk1') ? '/zk1' : '';
  return `${window.location.origin}${base}${path}`;
}

export const personalLink = (token: string) => appUrl(`/f/${token}`);
export const groupLink = (request: string) => appUrl(`/feedback/${request}`);

export function catLabel(cats: FbCategory[] | undefined, code: string) {
  const c = cats?.find((x) => x.code === code);
  return c ? `${c.icon} ${c.label}` : code;
}
