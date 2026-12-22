import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalize } from '../store.js';

const noteAfter = (note) => normalize({ plans: [{ id: 'a', name: 'Schema A', note }], sessions: [] }).plans[0].note;

test('het woord Warming-up verdwijnt uit het tekstveld van bestaande data', () => {
  assert.equal(noteAfter('Warming-up: roeien, 7 min'), 'Roeien, 7 min');
  assert.equal(noteAfter('warming up fietsen'), 'Fietsen');
});

test('een eigen warming-up blijft zoals hij is', () => {
  for (const note of ['Roeien, 7 min', 'roeien', 'HIIT, 5 min', 'Warming-up', '']) assert.equal(noteAfter(note), note);
  assert.equal(noteAfter(undefined), '');
});
