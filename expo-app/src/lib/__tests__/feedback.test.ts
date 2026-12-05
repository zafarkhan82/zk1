// Spiel-Feedback: Validierung und Fortschritt. Ausführen: npm test
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  blockReason,
  emptyDraft,
  mateList,
  payload,
  progress,
  screens,
  toggleLimited,
  toggleMate,
  validate,
  type FbDraft,
  type FbMate,
} from '@/lib/feedback-logic';

const ME = 'me';
const MATES: FbMate[] = [
  { player_id: 'a', nickname: 'Zoe', position: 'Sturm', jersey: 9 },
  { player_id: 'b', nickname: 'Ben', position: 'Tor', jersey: 1 },
  { player_id: 'c', nickname: 'Can', position: 'Abwehr', jersey: 4 },
  { player_id: 'd', nickname: 'Dana', position: null, jersey: null },
  { player_id: ME, nickname: 'Ich', position: 'Mittelfeld', jersey: 8 },
];
const SQUAD = MATES.map((m) => m.player_id);

function walk(d: FbDraft) {
  return screens(d).map((s) => progress(d, s));
}

describe('Fortschritt', () => {
  it('steigt monoton über alle Unter-Schritte', () => {
    for (const n of [0, 1, 2, 3]) {
      const d: FbDraft = { ...emptyDraft(), mates: ['a', 'b', 'c'].slice(0, n) };
      const vals = walk(d).map((p) => p.value);
      for (let i = 1; i < vals.length; i++) assert.ok(vals[i] > vals[i - 1], `n=${n}: ${vals.join(', ')}`);
      assert.equal(vals[vals.length - 1], 1);
    }
  });
  it('springt nicht zurück, wenn in Schritt 2 Mitspieler*innen dazukommen', () => {
    const before = progress(emptyDraft(), { step: 'wer', sub: 0 }).value;
    const d = { ...emptyDraft(), mates: ['a', 'b', 'c'] };
    assert.equal(progress(d, { step: 'wer', sub: 0 }).value, before);
    assert.ok(progress(d, { step: 'staerken', sub: 0 }).value > before);
  });
  it('zeigt „Schritt X von 6“ und Unter-Schritte', () => {
    const d = { ...emptyDraft(), mates: ['a', 'b'] };
    const p = progress(d, { step: 'staerken', sub: 1 });
    assert.equal(p.step, 3);
    assert.equal(p.of, 6);
    assert.deepEqual(p.sub, { at: 2, of: 2 });
  });
  it('bewertet in der Reihenfolge der Auswahl', () => {
    let d = emptyDraft();
    d = toggleMate(d, 'c', ME).draft;
    d = toggleMate(d, 'a', ME).draft;
    assert.deepEqual(
      screens(d).filter((s) => s.step === 'staerken').map((s) => d.mates[s.sub]),
      ['c', 'a'],
    );
  });
});

describe('Anzahl-Limits', () => {
  it('höchstens 3 Mitspieler*innen', () => {
    let d = emptyDraft();
    for (const id of ['a', 'b', 'c']) d = toggleMate(d, id, ME).draft;
    const r = toggleMate(d, 'd', ME);
    assert.equal(r.reached, true);
    assert.deepEqual(r.draft.mates, ['a', 'b', 'c']);
  });
  it('höchstens 2 Stärken bzw. 2 Punkte je Frage', () => {
    let l: string[] = [];
    l = toggleLimited(l, 'x', 2).list;
    l = toggleLimited(l, 'y', 2).list;
    const r = toggleLimited(l, 'z', 2);
    assert.equal(r.reached, true);
    assert.deepEqual(r.list, ['x', 'y']);
    assert.deepEqual(toggleLimited(r.list, 'x', 2).list, ['y']);
  });
  it('Abwählen entfernt auch die Stärken', () => {
    let d: FbDraft = { ...emptyDraft(), mates: ['a'], strengths: { a: ['fairplay'] } };
    d = toggleMate(d, 'a', ME).draft;
    assert.deepEqual(d.strengths, {});
  });
});

describe('Keine Selbstwahl', () => {
  it('eigener Name fehlt in der Liste', () => {
    assert.ok(!mateList(MATES, ME).some((m) => m.player_id === ME));
  });
  it('eigene Auswahl wird ignoriert und vom Server-Spiegel abgelehnt', () => {
    assert.deepEqual(toggleMate(emptyDraft(), ME, ME).draft.mates, []);
    const d: FbDraft = { ...emptyDraft(), feeling: 4, mates: [ME], strengths: { [ME]: ['fairplay'] } };
    assert.match(validate(d, ME, SQUAD) ?? '', /nicht selbst/);
  });
});

describe('Mitspielerliste', () => {
  it('sortiert nach Position, dann Name; Suche nach Name oder Nummer', () => {
    assert.deepEqual(mateList(MATES, ME).map((m) => m.nickname), ['Ben', 'Can', 'Zoe', 'Dana']);
    assert.deepEqual(mateList(MATES, ME, 'zo').map((m) => m.player_id), ['a']);
    assert.deepEqual(mateList(MATES, ME, '#4').map((m) => m.player_id), ['c']);
  });
});

describe('Weiter-Knopf', () => {
  it('Schritt 2 braucht eine Auswahl (Überspringen ist ein eigener Link)', () => {
    assert.ok(blockReason(emptyDraft(), { step: 'wer', sub: 0 }));
    assert.equal(blockReason({ ...emptyDraft(), mates: ['a'] }, { step: 'wer', sub: 0 }), null);
  });
  it('nennt immer einen Grund, wenn gesperrt', () => {
    const d = emptyDraft();
    for (const s of screens({ ...d, mates: ['a'] })) {
      const r = blockReason({ ...d, mates: ['a'] }, s);
      if (s.step !== 'nachricht' && s.step !== 'wer') assert.ok(r && r.length > 5, s.step);
    }
  });
});

describe('Absenden', () => {
  it('gültiges Feedback mit Lob in Auswahl-Reihenfolge', () => {
    const d: FbDraft = { feeling: 4, mates: ['c', 'a'], strengths: { a: ['torgefahr'], c: ['fairplay', 'pressing'] }, good: ['ballsicherheit'], work: ['kopfball'], note: '  Danke  ' };
    assert.equal(validate(d, ME, SQUAD), null);
    const p = payload(d);
    assert.deepEqual(p.p_praise.map((x) => x.player_id), ['c', 'a']);
    assert.equal(p.p_note, 'Danke');
  });
  it('lehnt zu langen Freitext, fehlende Stärken und Fremde ab', () => {
    const base: FbDraft = { ...emptyDraft(), feeling: 3 };
    assert.match(validate({ ...base, note: 'x'.repeat(281) }, ME, SQUAD) ?? '', /280/);
    assert.match(validate({ ...base, mates: ['a'] }, ME, SQUAD) ?? '', /1 oder 2/);
    assert.match(validate({ ...base, mates: ['zz'], strengths: { zz: ['x'] } }, ME, SQUAD) ?? '', /Kader/);
    assert.match(validate(emptyDraft(), ME, SQUAD) ?? '', /wie das Spiel/);
  });
});
