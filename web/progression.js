// Double progression with a rep goal. Port of Jeffit/Progression.swift.
//
// Every exercise has a rep goal (target) inside its range, e.g. 8 to 12.
// - All sets on the goal in the latest counted session: suggest 1 rep more.
// - All sets on the top of the range in 2 sessions: suggest 1 step heavier.
//   After the increase the goal starts at the bottom of the range again.
// - Below the range in 2 sessions: suggest 1 step back.
// Nothing changes by itself: the user confirms every suggestion.
// Sessions marked as a 'mindere dag' don't count. Only logs at the current
// working weight count.

export const WEIGHT_SESSIONS_NEEDED = 2;
export const REP_SESSIONS_NEEDED = 1;

// ---- Formatting ----

const nl = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 2 });

export function kg(value) {
  return nl.format(value);
}

export function weightText(weight) {
  return weight == null ? 'zonder gewicht' : `${kg(weight)} kg`;
}

/** 3 sets of 12 -> "12, 12, 12" */
export function repsText(sets, reps) {
  return Array(sets).fill(reps).join(', ');
}

// ---- Logs ----

/** 'minder' (doesn't count), 'normaal' or 'lekker'. Older data used a heavy flag. */
export function feelingOf(session) {
  return session.feeling ?? (session.heavy ? 'minder' : 'normaal');
}

/** All logs of an exercise, newest first, with date and heavy flag of their session. */
export function logsFor(exercise, sessions) {
  const out = [];
  for (const session of sessions) {
    for (const log of session.logs) {
      if (log.exerciseId === exercise.id) {
        out.push({ ...log, date: session.date, feeling: feelingOf(session), heavy: feelingOf(session) === 'minder', sessionId: session.id });
      }
    }
  }
  return out.sort((a, b) => new Date(b.date) - new Date(a.date));
}

/** Logs that count for suggestions: not from a heavy day, at the current weight. */
export function logsAtWeight(exercise, sessions) {
  return logsFor(exercise, sessions).filter(
    (log) => !log.heavy && sameWeight(log.weight, exercise.weight)
  );
}

function sameWeight(a, b) {
  if (a == null || b == null) return a == null && b == null;
  return Math.abs(a - b) < 0.001;
}

// ---- Same exercise in several schemas ----
//
// Exercises with the same name are one exercise: sessions count together and
// everything that drives the progression is kept equal. Notes and order stay
// per schema.

export const NEW_EXERCISE_NAME = 'Nieuwe oefening';
const SHARED_FIELDS = ['weight', 'targetReps', 'increment', 'targetSets', 'repMin', 'repMax', 'lastIncreaseDate'];

function nameKey(name) {
  const key = String(name ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  return key === NEW_EXERCISE_NAME.toLowerCase() ? '' : key;
}

/** All exercises with the same name, including this one. */
export function linked(exercise, exercises) {
  const key = nameKey(exercise.name);
  return key ? exercises.filter((e) => e === exercise || nameKey(e.name) === key) : [exercise];
}

/** The sessions as seen by this exercise: logs of linked exercises count as its own. */
export function sessionsFor(exercise, exercises, sessions) {
  const ids = new Set(linked(exercise, exercises).map((e) => e.id));
  if (ids.size < 2) return sessions;
  return sessions.map((session) => ({
    ...session,
    logs: session.logs.map((log) => (ids.has(log.exerciseId) ? { ...log, exerciseId: exercise.id } : log)),
  }));
}

/** Copies the shared fields of this exercise to the linked ones (mutates them). */
export function syncLinked(exercise, exercises) {
  for (const other of linked(exercise, exercises)) {
    if (other === exercise) continue;
    for (const field of SHARED_FIELDS) other[field] = exercise[field];
  }
}

/**
 * Makes linked exercises equal. The one you trained last wins; without
 * sessions the first one with a weight.
 */
export function reconcile(exercises, sessions) {
  const lastTrained = (e) => new Date(logsFor(e, sessions)[0]?.date ?? 0).getTime();
  const seen = new Set();
  for (const exercise of exercises) {
    if (seen.has(exercise)) continue;
    const group = linked(exercise, exercises);
    group.forEach((e) => seen.add(e));
    if (group.length < 2) continue;
    const [source] = [...group].sort(
      (a, b) => lastTrained(b) - lastTrained(a) || (b.weight != null) - (a.weight != null)
    );
    syncLinked(source, exercises);
  }
}

// ---- Rep goal ----

export function range(exercise) {
  const lo = Math.max(1, exercise.repMin);
  return { lo, hi: Math.max(lo, exercise.repMax) };
}

function clamp(value, { lo, hi }) {
  return Math.min(Math.max(value, lo), hi);
}

/** The current rep goal. Without a stored goal it comes from the latest session at this weight. */
export function target(exercise, sessions) {
  const r = range(exercise);
  if (exercise.targetReps != null) return clamp(exercise.targetReps, r);
  const last = logsAtWeight(exercise, sessions)[0];
  if (last && last.reps.length) return clamp(Math.min(...last.reps), r);
  return r.lo;
}

function allSetsAtLeast(log, exercise, reps) {
  return (
    log.reps.length > 0 &&
    log.reps.length >= Math.max(exercise.targetSets, 1) &&
    log.reps.every((r) => r >= reps)
  );
}

function belowRange(log, exercise) {
  return log.reps.some((r) => r < range(exercise).lo);
}

// ---- Suggestions ----

/**
 * Returns null or one of:
 * { type: 'moreReps', reps } | { type: 'moreWeight', weight } | { type: 'lessWeight', weight }
 */
export function suggestion(exercise, sessions) {
  const r = range(exercise);
  const atWeight = logsAtWeight(exercise, sessions);
  const goal = target(exercise, sessions);

  if (exercise.weight != null) {
    const recent = atWeight.slice(0, WEIGHT_SESSIONS_NEEDED);
    if (recent.length === WEIGHT_SESSIONS_NEEDED) {
      if (recent.every((log) => allSetsAtLeast(log, exercise, r.hi))) {
        return { type: 'moreWeight', weight: round2(exercise.weight + exercise.increment) };
      }
      if (recent.every((log) => belowRange(log, exercise))) {
        return { type: 'lessWeight', weight: round2(Math.max(0, exercise.weight - exercise.increment)) };
      }
    }
  }

  if (goal < r.hi) {
    const recent = atWeight.slice(0, REP_SESSIONS_NEEDED);
    if (recent.length === REP_SESSIONS_NEEDED && recent.every((log) => allSetsAtLeast(log, exercise, goal))) {
      // Start from what you actually did, not from the goal: 12, 12, 12 with
      // goal 9 means the next goal is the top of the range, not 10.
      const lowest = Math.min(...recent.map((log) => Math.min(...log.reps.slice(0, Math.max(exercise.targetSets, 1)))));
      return { type: 'moreReps', reps: Math.min(r.hi, Math.max(goal + 1, lowest + 1)) };
    }
  }
  return null;
}

function round2(value) {
  return Math.round(value * 100) / 100;
}

/** Applies a suggestion to the exercise (mutates it). */
export function apply(s, exercise, now = new Date()) {
  if (s.type === 'moreReps') {
    exercise.targetReps = s.reps;
  } else if (s.type === 'moreWeight') {
    exercise.weight = s.weight;
    exercise.lastIncreaseDate = now.toISOString();
    exercise.targetReps = range(exercise).lo;
  } else if (s.type === 'lessWeight') {
    exercise.weight = s.weight;
    exercise.targetReps = range(exercise).lo;
  }
}

/**
 * Records a finished exercise of a training (mutates the exercise).
 * entry: { weight, reps, suggestion }
 */
export function finish(exercise, { weight, reps, suggestion: next }) {
  const changed = !sameWeight(weight, exercise.weight);
  exercise.weight = weight;
  if (next?.type === 'moreReps') {
    // Goal not reached or set back: the old goal stays.
    if (!changed && reps.every((r) => r >= next.reps)) apply(next, exercise);
  } else if (next && sameWeight(weight, next.weight)) {
    apply(next, exercise);
    return;
  }
  // A weight of your own: the goal follows from what you did with it.
  if (changed) exercise.targetReps = null;
}

export function actionTitle(s) {
  if (s.type === 'moreReps') return `Doel naar ${s.reps}`;
  if (s.type === 'moreWeight') return `Naar ${weightText(s.weight)}`;
  return `Terug naar ${weightText(s.weight)}`;
}

export function reason(s, exercise, sessions) {
  const sets = Math.max(exercise.targetSets, 1);
  const r = range(exercise);
  if (s.type === 'moreReps') {
    const last = logsAtWeight(exercise, sessions)[0];
    return last ? `Vorige keer ${last.reps.join(', ')} gehaald` : `Vorige keer ${repsText(sets, target(exercise, sessions))} gehaald`;
  }
  if (s.type === 'moreWeight') return `${WEIGHT_SESSIONS_NEEDED}× ${repsText(sets, r.hi)} gehaald`;
  return `${WEIGHT_SESSIONS_NEEDED}× onder de ${r.lo} reps`;
}

export function hint(exercise, sessions) {
  const goal = target(exercise, sessions);
  const sets = Math.max(exercise.targetSets, 1);
  const top = range(exercise).hi;
  if (goal >= top) {
    return exercise.weight == null
      ? 'Je zit bovenin je bereik.'
      : `${WEIGHT_SESSIONS_NEEDED} trainingen ${repsText(sets, top)}? Dan stelt de app meer gewicht voor.`;
  }
  return `Alle sets op ${goal}? Dan stelt de app ${goal + 1} voor.`;
}

export function accessibleText(s) {
  if (s.type === 'moreReps') return `Voorstel: repdoel naar ${s.reps}`;
  if (s.type === 'moreWeight') return `Voorstel: gewicht naar ${weightText(s.weight)}`;
  return `Voorstel: gewicht terug naar ${weightText(s.weight)}`;
}

// ---- Growth ----

function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Average growth of the working weight over all exercises, in percent, per training day. */
export function growthSeries(exercises, sessions) {
  const perExercise = exercises
    .filter((ex) => linked(ex, exercises)[0] === ex) // linked exercises count once
    .map((ex) => logsFor(ex, sessionsFor(ex, exercises, sessions)).filter((l) => (l.weight ?? 0) > 0).reverse())
    .filter((list) => list.length > 0);
  const days = [...new Set(perExercise.flatMap((list) => list.map((l) => startOfDay(l.date))))].sort(
    (a, b) => a - b
  );
  return days
    .map((day) => {
      const end = day + 24 * 60 * 60 * 1000;
      const ratios = perExercise
        .map((list) => {
          const first = list[0].weight;
          const upTo = list.filter((l) => new Date(l.date).getTime() < end);
          if (!upTo.length) return null;
          return upTo[upTo.length - 1].weight / first - 1;
        })
        .filter((v) => v != null);
      if (!ratios.length) return null;
      return { date: new Date(day), percent: (ratios.reduce((a, b) => a + b, 0) / ratios.length) * 100 };
    })
    .filter(Boolean);
}

// ---- Weeks ----

/** Midnight on the Monday of the week `back` weeks before `date`. */
export function mondayOf(date, back = 0) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - back * 7);
  return d;
}

/** Monday to Sunday of the week `back` weeks before `date`. */
export function weekDays(date, back = 0) {
  return [...Array(7)].map((_, i) => {
    const d = mondayOf(date, back);
    d.setDate(d.getDate() + i);
    return d;
  });
}

/** Weeks from your first training up to and including this one, and always at least last week. */
export function weekCount(sessions, now = new Date()) {
  const first = Math.min(...sessions.map((s) => new Date(s.date).getTime()).filter(Number.isFinite));
  if (!Number.isFinite(first)) return 2;
  // Rounding absorbs the hour that daylight saving adds or removes.
  return Math.max(2, Math.round((mondayOf(now) - mondayOf(first)) / (7 * 24 * 3600 * 1000)) + 1);
}
