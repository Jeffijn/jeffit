import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  target,
  suggestion,
  apply,
  growthSeries,
  actionTitle,
  hint,
  linked,
  finish,
  sessionsFor,
  syncLinked,
  reconcile,
  weightText,
  weekDays,
  weekCount,
} from '../progression.js';

function exercise(overrides = {}) {
  return {
    id: 'ex1',
    name: 'Chest-supported row',
    weight: 36,
    increment: 2.5,
    targetSets: 3,
    repMin: 8,
    repMax: 12,
    targetReps: null,
    ...overrides,
  };
}

let day = 0;
function session(reps, { weight = 36, feeling = 'normaal', heavy, exerciseId = 'ex1' } = {}) {
  day += 1;
  return {
    id: `s${day}`,
    date: new Date(2026, 10, day, 18).toISOString(),
    ...(heavy === undefined ? { feeling } : { heavy }),
    planName: 'Schema B',
    logs: [{ exerciseId, exerciseName: 'Chest-supported row', order: 0, weight, reps }],
  };
}

test('zonder logs is het repdoel het minimum', () => {
  assert.equal(target(exercise(), []), 8);
});

test('zonder opgeslagen doel komt het repdoel uit de laatste training op dit gewicht', () => {
  const sessions = [session([10, 10, 9])];
  assert.equal(target(exercise(), sessions), 9);
});

test('een opgeslagen doel wint en blijft binnen het bereik', () => {
  assert.equal(target(exercise({ targetReps: 10 }), []), 10);
  assert.equal(target(exercise({ targetReps: 20 }), []), 12);
});

test('alle sets op het doel: voorstel voor 1 rep meer', () => {
  const sessions = [session([9, 9, 9])];
  const s = suggestion(exercise({ targetReps: 9 }), sessions);
  assert.deepEqual(s, { type: 'moreReps', reps: 10 });
  assert.equal(actionTitle(s), 'Doel naar 10');
});

test('doel niet gehaald: geen voorstel, het doel blijft staan', () => {
  const sessions = [session([9, 9, 8])];
  assert.equal(suggestion(exercise({ targetReps: 9 }), sessions), null);
});

test('te weinig sets telt niet als gehaald', () => {
  const sessions = [session([9, 9])];
  assert.equal(suggestion(exercise({ targetReps: 9 }), sessions), null);
});

test('2 trainingen op het maximum: voorstel voor 1 stap zwaarder', () => {
  const sessions = [session([12, 12, 12]), session([12, 12, 12])];
  const s = suggestion(exercise({ targetReps: 12 }), sessions);
  assert.deepEqual(s, { type: 'moreWeight', weight: 38.5 });
  assert.equal(actionTitle(s), 'Naar 38,5 kg');
});

test('1 training op het maximum is nog niet genoeg voor meer gewicht', () => {
  const sessions = [session([12, 12, 12])];
  assert.equal(suggestion(exercise({ targetReps: 12 }), sessions), null);
});

test('2 trainingen onder het minimum: voorstel voor 1 stap terug', () => {
  const sessions = [session([7, 7, 6]), session([8, 7, 7])];
  assert.deepEqual(suggestion(exercise(), sessions), { type: 'lessWeight', weight: 33.5 });
});

test('een mindere dag telt niet mee voor voorstellen', () => {
  const sessions = [session([12, 12, 12]), session([12, 12, 12], { feeling: 'minder' })];
  assert.equal(suggestion(exercise({ targetReps: 12 }), sessions), null);
  const tired = [session([6, 6, 6], { feeling: 'minder' }), session([6, 6, 6], { feeling: 'minder' })];
  assert.equal(suggestion(exercise(), tired), null);
});

test('een lekkere dag telt gewoon mee', () => {
  const sessions = [session([12, 12, 12], { feeling: 'lekker' }), session([12, 12, 12])];
  assert.deepEqual(suggestion(exercise({ targetReps: 12 }), sessions), { type: 'moreWeight', weight: 38.5 });
});

test('oude data met zware dag telt als mindere dag', () => {
  const sessions = [session([12, 12, 12]), session([12, 12, 12], { heavy: true })];
  assert.equal(suggestion(exercise({ targetReps: 12 }), sessions), null);
});

test('alleen logs op het huidige gewicht tellen mee', () => {
  const sessions = [session([12, 12, 12], { weight: 33.5 }), session([12, 12, 12])];
  assert.equal(suggestion(exercise({ targetReps: 12 }), sessions), null);
});

test('meer gewicht toepassen zet het repdoel terug op het minimum', () => {
  const ex = exercise({ targetReps: 12 });
  apply({ type: 'moreWeight', weight: 38.5 }, ex, new Date(2026, 11, 1));
  assert.equal(ex.weight, 38.5);
  assert.equal(ex.targetReps, 8);
  assert.ok(ex.lastIncreaseDate);
});

test('na het toepassen van 1 rep meer verdwijnt het voorstel', () => {
  const ex = exercise({ targetReps: 9 });
  const sessions = [session([9, 9, 9])];
  apply(suggestion(ex, sessions), ex);
  assert.equal(ex.targetReps, 10);
  assert.equal(suggestion(ex, sessions), null);
});

test('oefening zonder gewicht krijgt alleen repvoorstellen', () => {
  const ex = exercise({ weight: null, targetReps: 12 });
  const sessions = [session([12, 12, 12], { weight: null }), session([12, 12, 12], { weight: null })];
  assert.equal(suggestion(ex, sessions), null);
  assert.equal(hint(ex, sessions), 'Je zit bovenin je bereik.');
});

test('gemiddelde groei over oefeningen in procent', () => {
  const a = exercise({ id: 'a', name: 'Row' });
  const b = exercise({ id: 'b', name: 'Face pull' });
  const sessions = [
    session([8, 8, 8], { weight: 40, exerciseId: 'a' }),
    session([8, 8, 8], { weight: 20, exerciseId: 'b' }),
    session([8, 8, 8], { weight: 44, exerciseId: 'a' }),
  ];
  const series = growthSeries([a, b], sessions);
  assert.equal(series.length, 3);
  assert.equal(Math.round(series.at(-1).percent), 5); // (10% + 0%) / 2
});

test('gewicht wordt met een komma getoond', () => {
  assert.equal(weightText(33.5), '33,5 kg');
  assert.equal(weightText(null), 'zonder gewicht');
});

test('meer gehaald dan het doel: voorstel gaat uit van wat je echt deed', () => {
  assert.deepEqual(suggestion(exercise({ targetReps: 9 }), [session([10, 11, 10])]), { type: 'moreReps', reps: 11 });
  assert.deepEqual(suggestion(exercise({ targetReps: 9 }), [session([12, 12, 12])]), { type: 'moreReps', reps: 12 });
});

test('na 1 training op 3 x 12 met een lager doel: eerst doel 12, daarna pas meer gewicht', () => {
  const ex = exercise({ targetReps: 10 });
  const first = [session([12, 12, 12])];
  assert.deepEqual(suggestion(ex, first), { type: 'moreReps', reps: 12 });
  apply(suggestion(ex, first), ex);
  assert.equal(suggestion(ex, first), null);
  const second = [...first, session([12, 12, 12])];
  assert.deepEqual(suggestion(ex, second), { type: 'moreWeight', weight: 38.5 });
});

// Same exercise in two schemas

const pecA = (o) => exercise({ id: 'a', name: 'Pec-fly (machine)', ...o });
const pecB = (o) => exercise({ id: 'b', name: ' pec-fly  (Machine) ', ...o });

test('dezelfde naam is dezelfde oefening, hoofdletters en spaties tellen niet', () => {
  const a = pecA(), b = pecB(), other = exercise({ id: 'c', name: 'Face pull' });
  assert.deepEqual(linked(a, [a, b, other]), [a, b]);
  assert.deepEqual(linked(other, [a, b, other]), [other]);
});

test('nieuwe oefeningen zonder eigen naam worden niet gekoppeld', () => {
  const a = exercise({ id: 'a', name: 'Nieuwe oefening' }), b = exercise({ id: 'b', name: 'Nieuwe oefening' });
  assert.deepEqual(linked(a, [a, b]), [a]);
  const c = exercise({ id: 'c', name: '' }), d = exercise({ id: 'd', name: '' });
  assert.deepEqual(linked(c, [c, d]), [c]);
});

test('3 x 12 in schema A en in schema B telt samen als 2 trainingen', () => {
  const a = pecA({ targetReps: 12 }), b = pecB({ targetReps: 12 });
  const sessions = [session([12, 12, 12], { exerciseId: 'a' }), session([12, 12, 12], { exerciseId: 'b' })];
  assert.equal(suggestion(a, sessions), null);
  for (const ex of [a, b]) {
    assert.deepEqual(suggestion(ex, sessionsFor(ex, [a, b], sessions)), { type: 'moreWeight', weight: 38.5 });
  }
});

test('een aanpassing gaat mee naar het andere schema, notities niet', () => {
  const a = pecA({ notes: 'stand 4' }), b = pecB({ weight: 30, notes: 'stand 5' });
  apply({ type: 'moreWeight', weight: 38.5 }, a);
  syncLinked(a, [a, b]);
  assert.equal(b.weight, 38.5);
  assert.equal(b.targetReps, 8);
  assert.equal(b.notes, 'stand 5');
});

test('bij verschil wint de oefening die je het laatst trainde', () => {
  const a = pecA({ weight: 59 }), b = pecB({ weight: 52 });
  const sessions = [session([8, 8, 8], { exerciseId: 'a', weight: 59 }), session([9, 9, 9], { exerciseId: 'b', weight: 52 })];
  reconcile([a, b], sessions);
  assert.equal(a.weight, 52);
  const c = pecA({ weight: null }), d = pecB({ weight: 52 });
  reconcile([c, d], []);
  assert.equal(c.weight, 52);
});

test('een gedeelde oefening telt een keer mee in de groeigrafiek', () => {
  const a = pecA(), b = pecB(), c = exercise({ id: 'c', name: 'Face pull' });
  const sessions = [
    session([8, 8, 8], { weight: 40, exerciseId: 'a' }),
    session([8, 8, 8], { weight: 20, exerciseId: 'c' }),
    session([8, 8, 8], { weight: 44, exerciseId: 'b' }),
  ];
  assert.equal(Math.round(growthSeries([a, b, c], sessions).at(-1).percent), 5); // (10% + 0%) / 2
});

// Finishing an exercise

test('afronden: doel gehaald gaat omhoog, niet gehaald of teruggezet blijft staan', () => {
  const next = { type: 'moreReps', reps: 10 };
  const a = exercise({ targetReps: 9 });
  finish(a, { weight: 36, reps: [10, 10, 10], suggestion: next });
  assert.equal(a.targetReps, 10);
  const b = exercise({ targetReps: 9 });
  finish(b, { weight: 36, reps: [10, 9, 9], suggestion: next });
  assert.equal(b.targetReps, 9);
});

test('afronden: voorgesteld gewicht overnemen of terugzetten', () => {
  const next = { type: 'moreWeight', weight: 38.5 };
  const a = exercise({ targetReps: 12 });
  finish(a, { weight: 38.5, reps: [8, 8, 8], suggestion: next });
  assert.deepEqual([a.weight, a.targetReps], [38.5, 8]);
  const b = exercise({ targetReps: 12 });
  finish(b, { weight: 36, reps: [12, 12, 12], suggestion: next });
  assert.deepEqual([b.weight, b.targetReps], [36, 12]);
});

test('afronden met een zelf getypt gewicht: het doel volgt uit wat je deed', () => {
  const ex = exercise({ targetReps: 12 });
  finish(ex, { weight: 40, reps: [9, 9, 8], suggestion: { type: 'moreWeight', weight: 38.5 } });
  assert.equal(ex.weight, 40);
  assert.equal(target(ex, [session([9, 9, 8], { weight: 40 })]), 8);
});

test('weekoverzicht: maandag tot en met zondag, ook over de jaargrens', () => {
  const days = weekDays(new Date(2027, 0, 3, 23, 30)).map((d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()]);
  assert.deepEqual(days[0], [2026, 12, 28]);
  assert.deepEqual(days[6], [2027, 1, 3]);
  assert.equal(weekDays(new Date(2027, 0, 3), 2)[0].getDate(), 14);
});

test('weekoverzicht: loopt terug tot je eerste training, en altijd minstens 1 week', () => {
  const now = new Date(2026, 11, 22);
  const on = (...d) => ({ date: new Date(...d).toISOString() });
  assert.equal(weekCount([], now), 2);
  assert.equal(weekCount([on(2026, 11, 22)], now), 2);
  assert.equal(weekCount([on(2026, 11, 22), on(2026, 11, 6, 20)], now), 4);
  // Over de overgang van zomertijd naar wintertijd
  assert.equal(weekCount([on(2026, 9, 19)], now), 10);
});
