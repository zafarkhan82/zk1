import { exercisesFor, targetFor, type Exercise } from '@/data/exercises';
import { bestLevel, dayKey } from '@/lib/game';
import type { AgeGroup, AppState, ExerciseLog, Level } from '@/lib/types';

const NEXT: Record<string, Level> = { none: 'bronze', bronze: 'silber', silber: 'gold', gold: 'gold' };

/** Übung des Tages: wechselt täglich, ohne bereits Gemeistertes – gleich auf Start- und Trainingsseite */
export function todayMission(state: AppState, group: AgeGroup, premium: boolean) {
  const todayKey = dayKey(new Date());
  const all = exercisesFor(group);
  const seed = Number(todayKey.replace(/-/g, '')) % all.length;
  const rotated = [...all.slice(seed), ...all.slice(0, seed)];
  const mission = rotated.find((e) => (premium ? bestLevel(state.logs, e.id) !== 'gold' : !bestLevel(state.logs, e.id))) ?? rotated[0];
  const level: Level = premium ? NEXT[bestLevel(state.logs, mission.id) ?? 'none'] : 'bronze';
  const target =
    mission.measure === 'check' ? `ca. ${mission.minutes} Min.` : `Ziel: ${String(targetFor(mission, level, group)).replace('.', ',')} ${mission.unit}`;
  return { mission, level, target };
}

/** Bester Messwert einer Übung (bei „weniger ist besser“ der kleinste) */
export function bestValue(logs: ExerciseLog[], ex: Exercise): number | null {
  const vals = logs.filter((l) => l.exerciseId === ex.id && l.value != null).map((l) => l.value as number);
  if (!vals.length) return null;
  return ex.lowerIsBetter ? Math.min(...vals) : Math.max(...vals);
}
