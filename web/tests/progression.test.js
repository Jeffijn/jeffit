import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  target,
  suggestion,
  apply,
  growthSeries,
  actionTitle,
  hint,
  weightText,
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
  const a = exercise({ id: 'a' });
  const b = exercise({ id: 'b' });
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
