// Local storage for Jeffit: plans, exercises, sessions and the training in
// progress. Everything lives in one JSON document in localStorage.

import { NEW_EXERCISE_NAME } from './progression.js';

const KEY = 'jeffit.v1';
export const SCHEMA_VERSION = 1;

export function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

function newExercise(name, order, weight, increment = 2.5) {
  return {
    id: uid(),
    name,
    order,
    weight,
    increment,
    targetSets: 3,
    repMin: 8,
    repMax: 12,
    targetReps: null,
    notes: '',
    lastIncreaseDate: null,
  };
}

export function createExercise(plan) {
  const order = Math.max(-1, ...plan.exercises.map((e) => e.order)) + 1;
  const ex = newExercise(NEW_EXERCISE_NAME, order, null);
  plan.exercises.push(ex);
  return ex;
}

export function createPlan(state) {
  const order = Math.max(-1, ...state.plans.map((p) => p.order)) + 1;
  const letter = String.fromCharCode(65 + Math.min(state.plans.length, 25));
  const plan = { id: uid(), name: `Schema ${letter}`, note: '', order, exercises: [] };
  state.plans.push(plan);
  return plan;
}

/** Schema A and B, as in Jeffit/SeedData.swift. */
export function seed() {
  const warmup = 'Roeien, 7 min';
  const a = [
    ['Incline dumbbell press', 22, 2],
    ['Lat pulldown', 41, 2.5],
    ['Pec-fly (machine)', 59, 2.5],
    ['Lateral raise', 8, 1],
    ['Arm strekken staand', 18, 2.5],
  ];
  const b = [
    ['Converging chest press', 45, 2.5],
    ['Chest-supported row', 36, 2.5],
    ['Pec-fly (machine)', 52, 2.5],
    ['Face pull', 18, 2.5],
    ['Hanging knee raise of cable crunch', null, 2.5],
  ];
  const plan = (name, order, items) => ({
    id: uid(),
    name,
    note: warmup,
    order,
    exercises: items.map(([n, w, inc], i) => newExercise(n, i, w, inc)),
  });
  return {
    version: SCHEMA_VERSION,
    plans: [plan('Schema A', 0, a), plan('Schema B', 1, b)],
    sessions: [],
    draft: null,
    selectedPlan: 0,
    lastBackup: null,
  };
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return normalize(JSON.parse(raw));
  } catch (err) {
    console.error('Kon data niet lezen', err);
  }
  const fresh = seed();
  save(fresh);
  return fresh;
}

export function save(state) {
  localStorage.setItem(KEY, JSON.stringify(state));
}

/** The field is already called Warming-up, so "Warming-up: roeien" becomes "Roeien". */
function withoutWarmupLabel(note) {
  const rest = note.replace(/^\s*warming[\s-]?up\b\s*[:·-]?\s*/i, '');
  return rest && rest !== note ? rest[0].toUpperCase() + rest.slice(1) : note;
}

/** Fills in missing fields, so older exports keep working. */
export function normalize(data) {
  if (!data || !Array.isArray(data.plans) || !Array.isArray(data.sessions)) {
    throw new Error('Dit bestand is geen Jeffit-backup.');
  }
  for (const plan of data.plans) {
    plan.id ??= uid();
    plan.note = withoutWarmupLabel(plan.note ?? '');
    plan.exercises ??= [];
    for (const ex of plan.exercises) {
      ex.id ??= uid();
      ex.increment ??= 2.5;
      ex.targetSets ??= 3;
      ex.repMin ??= 8;
      ex.repMax ??= 12;
      ex.targetReps ??= null;
      ex.notes ??= '';
      ex.weight ??= null;
    }
  }
  for (const s of data.sessions) {
    s.id ??= uid();
    s.logs ??= [];
    // 'Zware dag' (heavy) became a choice of three: minder, normaal, lekker.
    s.feeling ??= s.heavy ? 'minder' : 'normaal';
    delete s.heavy;
  }
  if (data.draft) {
    data.draft.feeling ??= data.draft.heavy ? 'minder' : 'normaal';
    delete data.draft.heavy;
    for (const e of data.draft.entries ?? []) {
      e.expanded ??= false;
      e.dirty ??= false;
    }
  }
  data.version = SCHEMA_VERSION;
  data.draft ??= null;
  data.selectedPlan ??= 0;
  data.lastBackup ??= null;
  return data;
}

/** Asks the browser not to clear our storage. Returns true when granted. */
export async function persist() {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true;
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch {
    /* not supported */
  }
  return false;
}

export function exportJSON(state) {
  const copy = { ...state, draft: null, exportedAt: new Date().toISOString() };
  return JSON.stringify(copy, null, 2);
}

export function importJSON(text) {
  return normalize(JSON.parse(text));
}
