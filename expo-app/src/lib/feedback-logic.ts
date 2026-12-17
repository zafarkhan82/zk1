/**
 * Spiel-Feedback – reine Logik (ohne App/Server), damit sie getestet werden kann.
 * Die gleichen Regeln prüft der Server noch einmal (submit_match_feedback).
 */

export const MAX_MATES = 3;
export const MAX_STRENGTHS = 2;
export const MAX_SELF = 2;
export const NOTE_MAX = 280;

export const FEELINGS = [
  { v: 1, label: 'Schwach', emoji: '😞' },
  { v: 2, label: 'Durchwachsen', emoji: '😕' },
  { v: 3, label: 'Okay', emoji: '😐' },
  { v: 4, label: 'Gut', emoji: '🙂' },
  { v: 5, label: 'Stark', emoji: '🤩' },
] as const;

export interface FbCategory {
  kind: 'staerke' | 'entwicklung';
  code: string;
  label: string;
  icon: string;
}
export interface FbMate {
  player_id: string;
  nickname: string;
  position: string | null;
  jersey: number | null;
}

export interface FbDraft {
  feeling: number | null;
  /** Mitspieler*innen in der Reihenfolge der Auswahl */
  mates: string[];
  /** Stärken je Mitspieler*in */
  strengths: Record<string, string[]>;
  good: string[];
  work: string[];
  note: string;
}

export const emptyDraft = (): FbDraft => ({ feeling: null, mates: [], strengths: {}, good: [], work: [], note: '' });

/** Die sechs Hauptschritte. „Stärken“ hat je gewählter Mitspieler*in einen Unter-Schritt und entfällt, wenn niemand gewählt wurde. */
export const MAIN_STEPS = ['gefuehl', 'wer', 'staerken', 'gut', 'arbeit', 'nachricht'] as const;
export type MainStep = (typeof MAIN_STEPS)[number];

export interface Screen {
  step: MainStep;
  /** bei „staerken“: Index der Mitspieler*in */
  sub: number;
}

/** Alle Bildschirme in Reihenfolge – abhängig von der aktuellen Auswahl */
export function screens(d: FbDraft): Screen[] {
  const out: Screen[] = [];
  for (const step of MAIN_STEPS) {
    if (step === 'staerken') d.mates.forEach((_, i) => out.push({ step, sub: i }));
    else out.push({ step, sub: 0 });
  }
  return out;
}

/**
 * Fortschritt: Die Zahl der Hauptschritte (6) bleibt fest, Unter-Schritte füllen den dritten Abschnitt anteilig.
 * Dadurch steigt der Balken immer – auch wenn sich die Zahl der Mitspieler*innen ändert –, und „Schritt X von 6“ stimmt.
 * Ein übersprungener Schritt 3 zählt als erledigt.
 */
export function progress(d: FbDraft, s: Screen) {
  const main = MAIN_STEPS.indexOf(s.step);
  const subCount = s.step === 'staerken' ? Math.max(1, d.mates.length) : 1;
  const frac = s.step === 'staerken' ? (s.sub + 1) / subCount : 1;
  return {
    value: (main + frac) / MAIN_STEPS.length,
    step: main + 1,
    of: MAIN_STEPS.length,
    sub: s.step === 'staerken' ? { at: s.sub + 1, of: subCount } : null,
  };
}

/** Auswahl mit Obergrenze: an/aus; über dem Limit passiert nichts (und reached=true für den Hinweis) */
export function toggleLimited(list: string[], code: string, max: number): { list: string[]; reached: boolean } {
  if (list.includes(code)) return { list: list.filter((c) => c !== code), reached: false };
  if (list.length >= max) return { list, reached: true };
  return { list: [...list, code], reached: false };
}

/** Mitspieler*in an/aus – Reihenfolge der Auswahl bleibt erhalten, abgewählte verlieren ihre Stärken */
export function toggleMate(d: FbDraft, id: string, me: string): { draft: FbDraft; reached: boolean } {
  if (id === me) return { draft: d, reached: false };
  if (d.mates.includes(id)) {
    const strengths = { ...d.strengths };
    delete strengths[id];
    return { draft: { ...d, mates: d.mates.filter((m) => m !== id), strengths }, reached: false };
  }
  if (d.mates.length >= MAX_MATES) return { draft: d, reached: true };
  return { draft: { ...d, mates: [...d.mates, id] }, reached: false };
}

const POS_ORDER: Record<string, number> = { Tor: 1, Abwehr: 2, Mittelfeld: 3, Sturm: 4 };

/** Mitspielerliste: ohne mich, nach Position sortiert, mit Suche (Name oder Nummer) */
export function mateList(mates: FbMate[], me: string, query = ''): FbMate[] {
  const q = query.trim().toLowerCase();
  return mates
    .filter((m) => m.player_id !== me)
    .filter((m) => !q || m.nickname.toLowerCase().includes(q) || (m.jersey != null && String(m.jersey) === q.replace('#', '')))
    .sort((a, b) => (POS_ORDER[a.position ?? ''] ?? 5) - (POS_ORDER[b.position ?? ''] ?? 5) || a.nickname.localeCompare(b.nickname, 'de'));
}

/** Darf es weitergehen? Wenn nein: warum (für den Hinweis am gesperrten Knopf) */
export function blockReason(d: FbDraft, s: Screen): string | null {
  switch (s.step) {
    case 'gefuehl':
      return d.feeling == null ? 'Tippe zuerst an, wie das Spiel für dich war.' : null;
    case 'wer':
      return d.mates.length === 0 ? 'Wähle 1 bis 3 Mitspieler*innen – oder überspringe diesen Schritt.' : null;
    case 'staerken': {
      const n = (d.strengths[d.mates[s.sub]] ?? []).length;
      return n === 0 ? 'Wähle 1 oder 2 Stärken.' : null;
    }
    case 'gut':
      return d.good.length === 0 ? 'Wähle 1 oder 2 Punkte.' : null;
    case 'arbeit':
      return d.work.length === 0 ? 'Wähle 1 oder 2 Punkte.' : null;
    case 'nachricht':
      return d.note.length > NOTE_MAX ? `Höchstens ${NOTE_MAX} Zeichen.` : null;
  }
}

/** Vollständige Prüfung vor dem Absenden (gleiche Regeln wie der Server) */
export function validate(d: FbDraft, me: string, squad: string[]): string | null {
  if (d.feeling == null || d.feeling < 1 || d.feeling > 5) return 'Bitte wähle, wie das Spiel für dich war.';
  if (d.mates.length > MAX_MATES) return `Wähle höchstens ${MAX_MATES} Mitspieler*innen.`;
  if (new Set(d.mates).size !== d.mates.length) return 'Jede*n Mitspieler*in nur einmal wählen.';
  for (const m of d.mates) {
    if (m === me) return 'Du kannst dich nicht selbst loben.';
    if (!squad.includes(m)) return 'Mitspieler*in war nicht im Kader.';
    const n = (d.strengths[m] ?? []).length;
    if (n < 1 || n > MAX_STRENGTHS) return 'Wähle 1 oder 2 Stärken pro Mitspieler*in.';
  }
  if (d.good.length > MAX_SELF || d.work.length > MAX_SELF) return 'Bitte wähle höchstens 2 pro Frage.';
  if (d.note.length > NOTE_MAX) return `Höchstens ${NOTE_MAX} Zeichen.`;
  return null;
}

/** Daten fürs Absenden – Lob in der Reihenfolge der Auswahl */
export function payload(d: FbDraft) {
  return {
    p_feeling: d.feeling,
    p_praise: d.mates.map((id) => ({ player_id: id, strengths: d.strengths[id] ?? [] })),
    p_good: d.good,
    p_work: d.work,
    p_note: d.note.trim() || null,
  };
}

/** Bearbeiten: vorhandenes Feedback in einen Entwurf zurückverwandeln */
export function draftFrom(mine: { feeling: number; good: string[]; work: string[]; note: string | null; praise: { player_id: string; strengths: string[] }[] } | null): FbDraft {
  if (!mine) return emptyDraft();
  return {
    feeling: mine.feeling,
    mates: mine.praise.map((p) => p.player_id),
    strengths: Object.fromEntries(mine.praise.map((p) => [p.player_id, p.strengths])),
    good: mine.good ?? [],
    work: mine.work ?? [],
    note: mine.note ?? '',
  };
}

/** Frist als kurzer Text */
export function deadlineText(iso: string, now = Date.now()) {
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return 'Frist abgelaufen';
  const h = Math.floor(ms / 3600000);
  if (h < 1) return 'noch unter 1 Stunde';
  if (h < 48) return `noch ${h} Std.`;
  return `noch ${Math.floor(h / 24)} Tage`;
}
