import * as P from './progression.js';
import * as S from './store.js';

// Replaced by the deploy workflow with the commit and build time.
const BUILD = '__BUILD__';
const IS_LOCAL = BUILD === '__' + 'BUILD__';

let state = S.load();
const ui = { weeksBack: 0, editingLog: null, askDelete: false, askDiscard: false, persisted: null, message: null };

function commit() {
  S.save(state);
  render();
}

function saveQuietly() {
  S.save(state);
}

// ---------- Helpers ----------

const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const WEEKDAYS = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'];
const monthFmt = new Intl.DateTimeFormat('nl-NL', { month: 'long' });
const longFmt = new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' });
const shortFmt = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short' });
const stampFmt = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const month = (d) => monthFmt.format(new Date(d));
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const longDate = (d) => capital(longFmt.format(new Date(d)));
const shortDate = (d) => `${WEEKDAYS[new Date(d).getDay()]} ${shortFmt.format(new Date(d)).replace('.', '')}`;
const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();

function parseNumber(text) {
  const t = String(text).trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

const icons = {
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
  chevron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.3 4.3c.4-1.7 2.9-1.7 3.4 0a1.7 1.7 0 0 0 2.6 1.1c1.5-.9 3.3.8 2.4 2.4a1.7 1.7 0 0 0 1 2.5c1.8.4 1.8 2.9 0 3.4a1.7 1.7 0 0 0-1 2.6c.9 1.5-.9 3.3-2.4 2.4a1.7 1.7 0 0 0-2.6 1c-.4 1.8-2.9 1.8-3.4 0a1.7 1.7 0 0 0-2.5-1c-1.6.9-3.3-.9-2.4-2.4a1.7 1.7 0 0 0-1.1-2.6c-1.7-.4-1.7-2.9 0-3.4a1.7 1.7 0 0 0 1.1-2.5c-.9-1.6.8-3.3 2.4-2.4a1.7 1.7 0 0 0 2.5-1.1z"/><circle cx="12" cy="12" r="3"/></svg>',
  sliders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path pathLength="1" d="M4.5 12l5 5 10-10"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 7h15M9.5 7V5.2c0-.7.5-1.2 1.2-1.2h2.6c.7 0 1.2.5 1.2 1.2V7M6.5 7l.8 11.6c.1.8.7 1.4 1.5 1.4h6.4c.8 0 1.4-.6 1.5-1.4L17.5 7M10.2 11v5M13.8 11v5"/></svg>',
  pencil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z"/></svg>',
};

const allExercises = () => state.plans.flatMap((p) => p.exercises);
/** Sessions for this exercise, including the same exercise in other schemas. */
const sessionsFor = (ex) => P.sessionsFor(ex, allExercises(), state.sessions);
const syncLinked = (ex) => P.syncLinked(ex, allExercises());
const sortedPlans = () => [...state.plans].sort((a, b) => a.order - b.order);
const sortedExercises = (plan) => [...plan.exercises].sort((a, b) => a.order - b.order);
const findExercise = (id) => {
  for (const plan of state.plans) {
    const ex = plan.exercises.find((e) => e.id === id);
    if (ex) return { plan, ex };
  }
  return null;
};
const sessionsNewestFirst = () => [...state.sessions].sort((a, b) => new Date(b.date) - new Date(a.date));

/** The schema after the one of your last training: A, then B, then A again. */
function nextPlanIndex() {
  const plans = sortedPlans();
  const last = sessionsNewestFirst()[0];
  if (!plans.length || !last) return 0;
  let i = plans.findIndex((p) => p.id === last.planId);
  if (i < 0) i = plans.findIndex((p) => p.name === last.planName);
  return i < 0 ? 0 : (i + 1) % plans.length;
}

/** Before deleting: hand the logs to the same exercise in another schema, if there is one. */
function handOverLogs(ex, leaving = [ex]) {
  const heir = P.linked(ex, allExercises()).find((e) => !leaving.includes(e));
  if (!heir) return;
  for (const session of state.sessions) {
    for (const log of session.logs) if (log.exerciseId === ex.id) log.exerciseId = heir.id;
  }
}

function selectedPlan() {
  const plans = sortedPlans();
  if (!plans.length) return null;
  const i = Math.min(Math.max(state.selectedPlan ?? 0, 0), plans.length - 1);
  return plans[i];
}

function go(hash) {
  if (location.hash === hash) render();
  else location.hash = hash;
}

function back(fallback = '#/') {
  if (history.length > 1) history.back();
  else go(fallback);
}

// ---------- Building blocks ----------

/** Large (overview) or medium (screens with data in the header). */
function header({ top, body, size = 'medium' }) {
  return `<header class="header ${size}"><div class="header-top">${top}</div><div class="header-body">${body}</div></header>`;
}

/** Compact bar for settings and looking back: back button and title on one line. */
function compactHeader({ title, caption = '', titleId = '' }) {
  return `<header class="header compact">
    ${backButton()}
    <div class="compact-title">${caption ? `<span class="caption">${esc(caption)}</span>` : ''}<h1${titleId ? ` id="${titleId}"` : ''}>${esc(title)}</h1></div>
  </header>`;
}

function backButton(label = 'Terug', action = 'back') {
  return `<button class="icon-btn back" data-action="${action}" aria-label="${esc(label)}">${icons.back}</button>`;
}

function round(symbol, label, action, data = '') {
  return `<button class="round" data-action="${action}" ${data} aria-label="${esc(label)}">${symbol}</button>`;
}

/** The big weight between − and +: tap to type. */
function weightInput(weight, field, data) {
  const text = weight == null ? '' : P.kg(weight);
  return `<label class="big weight-input"><input type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" aria-label="Gewicht in kg" data-field="${field}" ${data} value="${esc(text)}" placeholder="–" size="${Math.max(text.length, 2)}"><span aria-hidden="true">kg</span></label>`;
}

function lineChart(values, height) {
  if (values.length < 2) return '';
  const w = 342;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pad = 6;
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * (w - 8);
    const y = pad + (1 - (v - min) / span) * (height - pad * 2);
    return [x.toFixed(1), y.toFixed(1)];
  });
  const last = pts[pts.length - 1];
  const grid = [pad, height / 2, height - pad]
    .map((y) => `<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="#d3cec4" stroke-width="1"/>`)
    .join('');
  return `<svg class="chart" viewBox="0 0 ${w} ${height}" height="${height}" preserveAspectRatio="none" aria-hidden="true">
    ${grid}
    <polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="#1d1d1d" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
    <circle cx="${last[0]}" cy="${last[1]}" r="4.5" fill="#1d1d1d"/>
  </svg>`;
}

function planPicker(action) {
  const plans = sortedPlans();
  const current = selectedPlan();
  return `<div class="picker" role="group" aria-label="Schema kiezen">${plans
    .map(
      (p, i) =>
        `<button data-action="${action}" data-index="${i}" aria-pressed="${p === current}">${esc(p.name)}</button>`
    )
    .join('')}</div>`;
}

function versionLine() {
  const text = IS_LOCAL ? 'lokale versie' : `versie ${BUILD}`;
  return `<p class="version">${esc(text)}</p>`;
}

// ---------- Overview ----------

/** "Schema A" -> "A". Falls back to the first letter of the name. */
function planLetter(name) {
  const words = String(name ?? '').trim().split(/\s+/);
  const last = words.at(-1) ?? '';
  if (words.length > 1 && last.length <= 2) return last.toUpperCase();
  return (words[0]?.[0] ?? '?').toUpperCase();
}

/** "Deze week", "Vorige week", or "1 t/m 7 dec" for older weeks. */
function weekName(days, back) {
  if (back === 0) return 'Deze week';
  if (back === 1) return 'Vorige week';
  const short = (d) => shortFmt.format(d).replace('.', '');
  const [first, last] = [days[0], days[6]];
  return `${first.getMonth() === last.getMonth() ? first.getDate() : short(first)} t/m ${short(last)}`;
}

/** Every week since your first training, side by side. You swipe through them; this week is the last one. */
function weekStrip() {
  const today = new Date();
  const byDay = new Map();
  for (const s of sessionsNewestFirst().reverse()) {
    const key = new Date(s.date).toDateString();
    byDay.set(key, [...(byDay.get(key) ?? []), s]);
  }
  const total = P.weekCount(state.sessions, today);
  ui.weeksBack = Math.min(ui.weeksBack, total - 1);
  const weeks = [...Array(total)].map((_, i) => {
    const back = total - 1 - i;
    const days = P.weekDays(today, back);
    const trained = days.filter((d) => byDay.has(d.toDateString())).length;
    const name = weekName(days, back);
    const items = days.map((d) => weekDay(d, byDay.get(d.toDateString()) ?? [], today)).join('');
    const title = `${name} · ${trained === 1 ? '1 training' : `${trained} trainingen`}`;
    return { title, html: `<ul class="week" data-title="${esc(title)}" aria-label="${esc(title)}"${back === ui.weeksBack ? '' : ' inert'}>${items}</ul>` };
  });
  return `<div class="row-between" style="margin-top:-12px">
      <span class="label" id="week-title" aria-live="polite">${esc(weeks[total - 1 - ui.weeksBack].title)}</span>
      <button class="small" style="min-height:44px;display:inline-flex;align-items:center;gap:2px" data-action="go" data-to="#/geschiedenis">Geschiedenis<span class="chevron" style="color:inherit">${icons.chevron}</span></button>
    </div>
    <div class="weeks" id="weeks">${weeks.map((w) => w.html).join('')}</div>`;
}

function weekDay(d, onDay, today) {
  const s = onDay[0];
  const letters = [...new Set(onDay.map((x) => planLetter(x.planName)))].join('·');
  const isToday = sameDay(d, today);
  const cls = `tile${s ? ' trained' : ''}${isToday ? ' today' : ''}`;
  const label = `${longDate(d)}${isToday ? ', vandaag' : ''}`;
  const tile = s
    ? `<button class="${cls}" data-action="open-session" data-id="${s.id}" aria-label="${esc(label)}, ${esc(onDay.map((x) => x.planName).join(' en '))} getraind. Bekijk training">${d.getDate()}</button>`
    : `<span class="${cls}" aria-label="${esc(label)}">${d.getDate()}</span>`;
  return `<li><span class="day-label" aria-hidden="true">${WEEKDAYS[d.getDay()]}</span>${tile}<span class="check" aria-hidden="true">${s ? `${icons.check}<span class="plan-letter">${esc(letters)}</span>` : ''}</span></li>`;
}

const DOUBLE_TAP = 300;
let weekTap = null;

/** Swiping is native scrolling. This keeps the title in step and adds double-tap to return to this week. */
function setupWeeks() {
  clearTimeout(weekTap);
  weekTap = null;
  const strip = document.getElementById('weeks');
  if (!strip) return;
  const weeks = [...strip.children];
  strip.scrollLeft = (weeks.length - 1 - ui.weeksBack) * strip.clientWidth;

  strip.addEventListener(
    'scroll',
    () => {
      if (!strip.clientWidth) return;
      const index = Math.min(weeks.length - 1, Math.max(0, Math.round(strip.scrollLeft / strip.clientWidth)));
      const back = weeks.length - 1 - index;
      if (back === ui.weeksBack) return;
      ui.weeksBack = back;
      weeks.forEach((w, i) => (w.inert = i !== index));
      document.getElementById('week-title').textContent = weeks[index].dataset.title;
    },
    { passive: true }
  );

  // In an older week a tap on a training waits a moment, in case it is the first half of a double-tap.
  strip.addEventListener('click', (event) => {
    if (weekTap) {
      event.stopPropagation();
      clearTimeout(weekTap);
      weekTap = null;
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      strip.scrollTo({ left: strip.scrollWidth, behavior: calm ? 'auto' : 'smooth' });
      return;
    }
    if (ui.weeksBack === 0 || event.detail === 0) return;
    event.stopPropagation();
    const id = event.target.closest('[data-action="open-session"]')?.dataset.id;
    weekTap = setTimeout(() => {
      weekTap = null;
      if (id) actions['open-session']({ id });
    }, DOUBLE_TAP);
  });
}

function exerciseRow(ex, action) {
  const s = P.suggestion(ex, sessionsFor(ex));
  const goal = P.target(ex, sessionsFor(ex));
  const sets = Math.max(ex.targetSets, 1);
  const repArrow = s?.type === 'moreReps' ? ' <span style="color:var(--cream)" aria-hidden="true">↑</span>' : '';
  const weightArrow = s?.type === 'moreWeight' ? ' ↑' : s?.type === 'lessWeight' ? ' ↓' : '';
  const label = `${ex.name}, ${sets} keer ${goal} reps, ${P.weightText(ex.weight)}${s ? `. ${P.accessibleText(s)}` : ''}`;
  return `<button class="list-row" data-action="${action}" data-id="${ex.id}" aria-label="${esc(label)}">
    <span class="grow"><span class="name">${esc(ex.name)}</span><span class="meta">${P.repsText(sets, goal)}${repArrow}</span></span>
    <span class="value">${ex.weight == null ? '–' : `${P.kg(ex.weight)} kg`}${weightArrow}</span>
    <span class="chevron">${icons.chevron}</span>
  </button>`;
}

function overview() {
  const growth = P.growthSeries(allExercises(), state.sessions);
  const last = growth.at(-1);
  const plan = selectedPlan();
  const draft = state.draft;
  const draftPlan = draft && state.plans.find((p) => p.id === draft.planId);

  const headerBody = last
    ? `<div class="big-number large" aria-label="Gemiddeld ${Math.round(last.percent)} procent zwaarder">${last.percent >= 0 ? '+' : ''}${Math.round(last.percent)}%</div>${lineChart(growth.map((g) => g.percent), 100)}`
    : `<h1 style="font-size:24px">Nog geen trainingen</h1><p class="sub" style="margin:0">Na je eerste training zie je hier hoe je gewichten groeien.</p>`;

  const exercises = plan ? sortedExercises(plan) : [];
  const list = !plan
    ? `<p class="muted">Nog geen schema's. Maak er een aan via het tandwiel.</p>`
    : exercises.length
      ? exercises.map((ex) => exerciseRow(ex, 'open-exercise')).join('')
      : `<p class="muted small">Dit schema heeft nog geen oefeningen. Voeg ze toe via het tandwiel.</p>`;

  // Floats over the content, always in view at the bottom of the screen.
  const resume =
    draft && draftPlan
      ? `<div class="float-bar"><div class="float-card">
          <span class="grow"><span class="name">${esc(draftPlan.name)} bezig</span><span class="meta">${draft.entries.filter((e) => e.done).length} van ${draft.entries.length} gedaan</span></span>
          <button class="primary compact" data-action="resume">Ga verder</button>
        </div></div>`
      : '';

  const start =
    plan && exercises.length && !(draft && draftPlan)
      ? `<button class="primary" data-action="start">Start ${esc(plan.name)}</button>`
      : '';

  return `<div class="page">
    ${header({
      top: `<span class="caption">Gemiddelde groei${growth.length ? ` sinds ${month(growth[0].date)}` : ''}</span>
            <button class="icon-btn end" data-action="go" data-to="#/instellingen" aria-label="Instellingen">${icons.gear}</button>`,
      body: headerBody,
      size: 'large',
    })}
    <main class="content">
      ${weekStrip()}
      ${plan ? planPicker('pick-plan') : ''}
      <div style="margin-top:8px">${list}</div>
    </main>
    ${resume || `<div class="bottom plain">${start}</div>`}
  </div>`;
}

// ---------- Training ----------

// Tapping the face goes through these in order, and then starts over.
const FEELINGS = [
  {
    value: 'normaal',
    label: 'Normaal',
    face: '<path d="M9 9.6v.4M15 9.6v.4M8 14c1 1.6 2.4 2.4 4 2.4s3-.8 4-2.4"/>',
  },
  {
    value: 'lekker',
    label: 'Erg lekker',
    face: '<path d="M7.4 10.3c.5-1.3 2.5-1.3 3 0M13.6 10.3c.5-1.3 2.5-1.3 3 0"/><path fill="currentColor" d="M7.8 13.4h8.4c0 2.5-1.8 4.3-4.2 4.3s-4.2-1.8-4.2-4.3z"/>',
  },
  { value: 'minder', label: 'Mindere dag', face: '<path d="M9 9.6v.4M15 9.6v.4M8.5 15h7"/>' },
];
const feelingInfo = (value) => FEELINGS.find((f) => f.value === value) ?? FEELINGS[0];
const nextFeeling = (value) => FEELINGS[(FEELINGS.indexOf(feelingInfo(value)) + 1) % FEELINGS.length];

const FEELING_TAG = { minder: 'mindere dag', lekker: 'erg lekker' };

function feelingTag(feeling) {
  return FEELING_TAG[feeling] ? `<span class="tag">${FEELING_TAG[feeling]}</span>` : '';
}

/** Only shown when it is not a normal day, so the bar stays small. */
function feelingNote(current) {
  const now = feelingInfo(current);
  if (now.value === 'normaal') return '';
  return `<span class="small muted" role="status"><span style="color:var(--cream)">${now.label}</span>${now.value === 'minder' ? ' · telt niet mee voor je voorstellen' : ''}</span>`;
}

/** One round button with a face. Tapping it goes to the next feeling. */
function feelingButton(current, action) {
  const now = feelingInfo(current);
  return `<button class="feeling-btn${now.value === 'normaal' ? '' : ' marked'}" data-action="${action}" aria-label="Hoe ging het? ${now.label}. Tik voor ${nextFeeling(current).label}">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/>${now.face}</svg>
  </button>`;
}

const calmMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Fixed scatter between 0 and 1, so lines look loose without a visible pattern. */
const loose = (n) => Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1;

/** Little lines around a centre, one every 360 / count degrees. */
const rays = (count) => [...Array(count)].map((_, i) => `<i style="--turn:${(360 / count) * i}deg"></i>`).join('');

const FX_TIME = 800;

/** A short effect behind the bottom bar: lines shoot up, a ring spreads, or a few lines sink. */
function playFeeling(value) {
  const button = document.querySelector('.feeling-btn');
  const bar = button?.closest('.bottom');
  if (!bar || calmMotion()) return;
  button.classList.add('pop');
  const fx = document.createElement('div');
  fx.className = `fx ${value}`;
  fx.setAttribute('aria-hidden', 'true');
  if (value === 'normaal') {
    const b = button.getBoundingClientRect();
    const box = bar.getBoundingClientRect();
    const place = `left:${b.left - box.left}px;bottom:${box.bottom - b.bottom}px;width:${b.width}px;height:${b.height}px`;
    fx.innerHTML = `<i style="${place}"></i><i style="${place};animation-delay:90ms"></i>`;
  } else {
    const count = value === 'lekker' ? 28 : 9;
    // Evenly spread across the width, with loose timing and length so no pattern shows.
    fx.innerHTML = [...Array(count)]
      .map((_, i) => {
        const [x, size, wait] = [loose(i + 1), loose(i + 51), loose(i + 101)];
        return `<i style="left:${((i + 0.2 + x * 0.6) / count) * 100}%;height:${Math.round(16 + size * 40)}px;animation-delay:${Math.round(wait * 200)}ms"></i>`;
      })
      .join('');
  }
  bar.append(fx);
  setTimeout(() => fx.remove(), FX_TIME);
}

function startTraining(plan) {
  state.draft = {
    planId: plan.id,
    startedAt: new Date().toISOString(),
    feeling: 'normaal',
    entries: sortedExercises(plan).map((ex) => {
      // The next step is filled in already; what you save is what counts.
      const s = P.suggestion(ex, sessionsFor(ex));
      const lo = P.range(ex).lo;
      const reps = !s ? P.target(ex, sessionsFor(ex)) : s.type === 'moreReps' ? s.reps : lo;
      const weight = s && s.type !== 'moreReps' ? s.weight : ex.weight;
      return {
        exerciseId: ex.id,
        weight,
        reps: Array(Math.max(ex.targetSets, 1)).fill(reps),
        suggestion: s,
        done: false,
        expanded: false,
        dirty: false,
      };
    }),
  };
  S.save(state);
  go('#/training');
}

/** "Roeien" becomes "roeien" after a label. Abbreviations such as "HIIT" keep their capitals. */
const midSentence = (text) => (/^\p{Lu}(\p{Ll}|\s)/u.test(text) ? text[0].toLowerCase() + text.slice(1) : text);

/** Bin in the header. It opens a small menu with the one action; tapping anywhere else closes it. */
function discardMenu() {
  const open = ui.askDiscard;
  return `<div class="menu-anchor">
    <button class="icon-btn end" data-action="toggle-discard" aria-label="Training verwijderen" aria-haspopup="menu" aria-expanded="${open}">${icons.trash}</button>
    ${open
      ? `<button class="menu-backdrop" data-action="close-discard" tabindex="-1" aria-label="Menu sluiten"></button>
         <div class="menu" role="menu"><button role="menuitem" class="danger-text" data-action="discard-training">${icons.trash}Training verwijderen</button></div>`
      : ''}
  </div>`;
}

function training() {
  const draft = state.draft;
  const plan = draft && state.plans.find((p) => p.id === draft.planId);
  if (!draft || !plan) {
    state.draft = null;
    saveQuietly();
    return overview();
  }
  draft.entries = draft.entries.filter((e) => findExercise(e.exerciseId));

  const rows = draft.entries
    .map((entry, i) => {
      const { ex } = findExercise(entry.exerciseId);
      return entry.expanded ? openCard(entry, ex, i) : todoRow(entry, ex, i);
    })
    .join('');

  return `<div class="page">
    ${header({
      top: `${backButton('Terug naar overzicht. De training blijft bewaard', 'leave-training')}${discardMenu()}`,
      body: `<h1 style="font-size:28px">${esc(plan.name)}</h1>`,
    })}
    <main class="content tight">
      ${plan.note ? `<p class="warmup">Warming-up: ${esc(midSentence(plan.note))}</p>` : ''}
      ${rows}
    </main>
    <div class="bottom">
      ${feelingNote(draft.feeling)}
      <div class="finish-row">
        ${feelingButton(draft.feeling, 'next-feeling')}
        <button class="primary" data-action="finish">Training afronden</button>
      </div>
    </div>
  </div>`;
}

function checkButton(entry, ex, i) {
  return `<button class="check-btn" data-action="toggle-done" data-index="${i}" role="checkbox" aria-checked="${entry.done}" aria-label="${esc(`${ex.name} afvinken`)}">
    <span class="circle ${entry.done ? 'done' : ''}" aria-hidden="true">${entry.done ? icons.check : ''}</span>
  </button>`;
}

/** Compared with the weight you worked with last time. */
function entryWeightMark({ exerciseId, weight }) {
  const before = findExercise(exerciseId)?.ex.weight;
  if (weight == null || before == null || weight === before) return '';
  return weight > before ? ' ↑' : ' ↓';
}

function entryWeight(entry) {
  const mark = entryWeightMark(entry);
  const text = entry.weight == null ? '–' : `${P.kg(entry.weight)} kg`;
  return `${esc(text)}${mark ? `<span class="raise" aria-hidden="true">${mark}</span>` : ''}`;
}

/** The same row in both states, so nothing moves when it opens or closes. */
function entryRow(entry, ex, i) {
  const s = entry.suggestion;
  const repsUp = s?.type === 'moreReps' && !entry.done && entry.reps.every((r) => r >= s.reps);
  const weightMark = entryWeightMark(entry);
  const sub = entry.reps.join(', ');
  const change = repsUp || weightMark === ' ↑' ? 'Hoger dan vorige keer. ' : weightMark === ' ↓' ? 'Lichter dan vorige keer. ' : '';
  const label = `${ex.name}. ${sub}, ${P.weightText(entry.weight)}. ${change}${entry.expanded ? 'Inklappen' : 'Openen om aan te passen'}`;
  return `<div class="todo-row">
    ${checkButton(entry, ex, i)}
    <button class="todo-title" data-action="toggle-expand" data-index="${i}" aria-expanded="${!!entry.expanded}" aria-label="${esc(label)}">
      <span class="grow">
        <span style="font-size:16px;${entry.done ? 'color:var(--muted)' : ''}">${esc(ex.name)}</span>
        <span class="small muted">${esc(sub)}${repsUp ? ' <span class="raise" aria-hidden="true">↑</span>' : ''}</span>
      </span>
      <span class="value">${entryWeight(entry)}</span>
      <span class="chevron${entry.expanded ? ' up' : ''}" aria-hidden="true">${icons.chevron}</span>
    </button>
  </div>`;
}

function openCard(entry, ex, i) {
  const next = entry.suggestion;
  const suggestionRow = next
    ? `<p class="small muted" style="margin:0 0 8px">${next.type === 'lessWeight' ? '↓ Lichter dan vorige keer' : '↑ Hoger dan vorige keer'} · ${esc(P.reason(next, ex, sessionsFor(ex)))}</p>`
    : '';
  const sets = entry.reps
    .map(
      (r, set) => `<div class="set-row"><span class="set-label">Set ${set + 1}</span>
        ${round('−', `Set ${set + 1}: 1 rep minder`, 'rep', `data-index="${i}" data-set="${set}" data-delta="-1"`)}
        <span class="reps" aria-label="Set ${set + 1}: ${r} reps">${r}</span>
        ${round('+', `Set ${set + 1}: 1 rep meer`, 'rep', `data-index="${i}" data-set="${set}" data-delta="1"`)}</div>`
    )
    .join('');
  return `<section class="entry open" aria-label="${esc(ex.name)}">
    ${entryRow(entry, ex, i)}
    <div class="card card-body">
      ${ex.notes ? `<p class="small muted" style="margin:0 0 4px">${esc(ex.notes)}</p>` : ''}
      ${suggestionRow}
      <div class="stepper">
        ${round('−', 'Gewicht 1 stap lager', 'weight', `data-index="${i}" data-delta="-1"`)}
        ${weightInput(entry.weight, 'entry-weight', `data-index="${i}"`)}
        ${round('+', 'Gewicht 1 stap hoger', 'weight', `data-index="${i}" data-delta="1"`)}
      </div>
      ${sets}
      <div class="set-actions divider">
        <button data-action="add-set" data-index="${i}">+ Set</button>
        ${entry.reps.length > 1 ? `<button data-action="remove-set" data-index="${i}">− Set</button>` : ''}
      </div>
      <button class="primary compact" data-action="save-entry" data-index="${i}" style="margin-top:6px" ${entry.dirty ? '' : 'hidden'}>Opslaan</button>
    </div>
  </section>`;
}

function todoRow(entry, ex, i) {
  return `<div class="entry">${entryRow(entry, ex, i)}</div>`;
}

/** Ticking off: the circle pops, the check draws itself and a few rays shoot out. */
function playCheck(index) {
  const button = document.querySelector(`.check-btn[data-index="${index}"]`);
  if (!button || calmMotion()) return;
  const entry = button.closest('.entry');
  const burst = document.createElement('span');
  burst.className = 'burst';
  burst.setAttribute('aria-hidden', 'true');
  burst.innerHTML = rays(8);
  button.append(burst);
  entry.classList.add('just-done');
  setTimeout(() => {
    burst.remove();
    entry.classList.remove('just-done');
  }, 600);
}

// After a bad day nothing extra happens: the training is saved and you are back on the overview.
const PARTY = {
  normaal: { text: 'Goed gedaan', hold: 800, rays: 0, lines: 0 },
  lekker: { text: 'Wat een training', hold: 1250, rays: 16, lines: 44 },
};
const PARTY_IN = 320;

/**
 * Full screen after saving. A cream circle grows out of the button, and at the end
 * the cream folds up into the header of the overview. `showNext` runs once the screen is covered.
 */
function playFinish(feeling, from, showNext) {
  const party = PARTY[feeling];
  if (!party || calmMotion()) return showNext();
  const x = from.left + from.width / 2;
  const y = from.top + from.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const el = document.createElement('div');
  el.className = `party ${feeling}`;
  const lines = [...Array(party.lines)]
    .map((_, i) => {
      const [left, size, wait, thick] = [loose(i + 1), loose(i + 51), loose(i + 101), loose(i + 151)];
      return `<i style="left:${((i + left) / party.lines) * 100}%;width:${thick > 0.7 ? 4 : 2}px;height:${Math.round(40 + size * 130)}px;animation-delay:${Math.round(160 + wait * 560)}ms"></i>`;
    })
    .join('');
  el.innerHTML = `<div class="party-lines" aria-hidden="true">${lines}</div>
    <div class="party-body">
      <div class="party-face" aria-hidden="true"><b></b><b></b><span class="party-rays">${rays(party.rays)}</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/>${feelingInfo(feeling).face}</svg></div>
      <p role="status">${party.text}</p>
    </div>`;
  document.body.append(el);
  el.animate([{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${radius}px at ${x}px ${y}px)` }], {
    duration: PARTY_IN,
    easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
    fill: 'both',
  });
  setTimeout(showNext, PARTY_IN + 20);
  setTimeout(() => {
    const header = document.querySelector('#app .header');
    const box = header?.getBoundingClientRect();
    el.classList.add('leaving');
    if (box) {
      const round = getComputedStyle(header).borderBottomLeftRadius;
      const end = `inset(${box.top}px ${innerWidth - box.right}px ${innerHeight - box.bottom}px ${box.left}px round 0px 0px ${round} ${round})`;
      el.animate([{ clipPath: 'inset(0px 0px 0px 0px round 0px 0px 0px 0px)' }, { clipPath: end }], {
        duration: 320,
        easing: 'cubic-bezier(0.4, 0, 0.1, 1)',
        fill: 'both',
      });
    }
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, delay: 300, fill: 'both' });
    setTimeout(() => el.remove(), 480);
  }, party.hold);
}

function finishTraining() {
  const draft = state.draft;
  const plan = state.plans.find((p) => p.id === draft.planId);
  const done = draft.entries.map((e, i) => ({ e, i })).filter(({ e }) => e.done);
  if (done.length) {
    const session = {
      id: S.uid(),
      date: new Date().toISOString(),
      planId: plan?.id ?? null,
      planName: plan?.name ?? 'Training',
      feeling: draft.feeling ?? 'normaal',
      logs: done.map(({ e, i }) => {
        const { ex } = findExercise(e.exerciseId);
        P.finish(ex, e);
        syncLinked(ex);
        return { exerciseId: ex.id, exerciseName: ex.name, order: i, weight: e.weight, reps: [...e.reps] };
      }),
    };
    state.sessions.push(session);
    state.selectedPlan = nextPlanIndex();
  }
  const feeling = draft.feeling ?? 'normaal';
  const from = document.querySelector('[data-action="finish"]').getBoundingClientRect();
  state.draft = null;
  S.save(state);
  if (done.length) playFinish(feeling, from, () => go('#/'));
  else go('#/');
}

// ---------- Exercise progress ----------

function exerciseProgress(id) {
  const found = findExercise(id);
  if (!found) return notFound();
  const { ex } = found;
  const logs = P.logsFor(ex, sessionsFor(ex));
  const weighted = logs.filter((l) => l.weight != null).reverse();
  const first = weighted[0];
  let sub = P.weightText(ex.weight);
  if (first && ex.weight != null && first.weight !== ex.weight) {
    const diff = ex.weight - first.weight;
    sub += ` · ${diff > 0 ? '+' : '−'}${P.kg(Math.abs(diff))} kg sinds ${month(first.date)}`;
  }
  const r = P.range(ex);
  const goal = P.target(ex, sessionsFor(ex));
  const ladder = [];
  for (let n = r.lo; n <= r.hi; n++) {
    const cls = n < goal ? 'below' : n === goal ? 'goal' : n === goal + 1 ? 'next' : '';
    ladder.push(
      `<button class="${cls}" data-action="set-goal" data-id="${ex.id}" data-reps="${n}" aria-label="Repdoel ${n}" aria-pressed="${n === goal}">${n}</button>`
    );
  }
  const s = P.suggestion(ex, sessionsFor(ex));
  const suggest = s
    ? `<span>${esc(P.reason(s, ex, sessionsFor(ex)))}</span><button class="outline" data-action="accept" data-id="${ex.id}">${esc(P.actionTitle(s))}</button>`
    : `<span>${esc(P.hint(ex, sessionsFor(ex)))}</span>`;
  const history = logs.length
    ? logs
        .map(
          (l) => `<button class="list-row" data-action="open-session" data-id="${l.sessionId}" style="min-height:52px">
          <span class="muted" style="width:84px;font-size:14px">${esc(shortDate(l.date))}</span>
          <span class="grow" style="font-size:15px">${esc(l.reps.join(', '))}</span>
          ${feelingTag(l.feeling)}
          <span class="value" style="font-size:15px">${esc(P.weightText(l.weight))}</span>
        </button>`
        )
        .join('')
    : '<p class="small muted">Nog geen trainingen met deze oefening.</p>';

  return `<div class="page">
    ${header({
      top: `${backButton()}<button class="icon-btn end" data-action="go" data-to="#/instellingen/oefening/${ex.id}" aria-label="Oefening instellen">${icons.sliders}</button>`,
      body: `<h1 class="small">${esc(ex.name)}</h1><span class="caption">${esc(sub)}</span>${lineChart(weighted.map((l) => l.weight), 50)}`,
    })}
    <main class="content">
      <div class="row-between"><span class="label">Repdoel</span><span class="label">bereik ${r.lo} tot ${r.hi}</span></div>
      <div class="ladder" role="group" aria-label="Repdoel kiezen">${ladder.join('')}</div>
      <div class="suggest">${suggest}</div>
      <div style="border-top:1px solid var(--line);margin-top:8px;padding-top:12px" class="label">Geschiedenis</div>
      ${history}
    </main>
  </div>`;
}

// ---------- Settings ----------

function settings() {
  const plan = selectedPlan();
  const exercises = plan ? sortedExercises(plan) : [];
  const plans = sortedPlans();
  const idx = plan ? plans.indexOf(plan) : -1;
  const rows = exercises
    .map((ex) => {
      const r = P.range(ex);
      const weightPart = ex.weight == null ? 'zonder gewicht' : `stap ${P.weightText(ex.increment)}`;
      return `<button class="list-row" data-action="go" data-to="#/instellingen/oefening/${ex.id}">
        <span class="grow"><span class="name">${esc(ex.name)}</span><span class="meta">${Math.max(ex.targetSets, 1)} sets · ${r.lo} tot ${r.hi} reps · ${esc(weightPart)}</span></span>
        <span class="chevron">${icons.chevron}</span></button>`;
    })
    .join('');

  const persisted =
    ui.persisted === null ? '' : ui.persisted ? 'Opslag is beschermd tegen opruimen.' : 'iOS kan de opslag opruimen. Maak af en toe een backup.';
  const lastBackup = state.lastBackup ? `Laatste backup: ${stampFmt.format(new Date(state.lastBackup))}.` : 'Nog geen backup gemaakt.';

  return `<div class="page">
    ${compactHeader({ title: 'Instellingen' })}
    <main class="content">
      <div style="display:flex;gap:8px;align-items:center">
        ${plan ? planPicker('pick-plan') : ''}
        ${round('+', 'Schema toevoegen', 'add-plan')}
      </div>
      ${
        plan
          ? `<div style="margin-top:12px">
          <div class="field-row"><label for="plan-name">Naam</label><input id="plan-name" data-field="plan-name" value="${esc(plan.name)}" placeholder="–" autocomplete="off"></div>
          <div class="field-row"><label for="plan-note">Warming-up</label><input id="plan-note" data-field="plan-note" value="${esc(plan.note)}" placeholder="–" autocomplete="off"></div>
          <div class="counter"><span class="grow">Volgorde</span>
            ${round('←', 'Schema naar links', 'move-plan', `data-delta="-1" ${idx <= 0 ? 'disabled' : ''}`)}
            ${round('→', 'Schema naar rechts', 'move-plan', `data-delta="1" ${idx >= plans.length - 1 ? 'disabled' : ''}`)}
          </div>
        </div>
        <div class="label section-gap">Oefeningen</div>
        ${rows}
        <button class="list-row" data-action="add-exercise" style="min-height:52px"><span style="font-size:20px" aria-hidden="true">+</span><span class="name">Oefening toevoegen</span></button>
        <button class="text-btn danger-text section-gap" data-action="delete-plan">Schema verwijderen</button>`
          : ''
      }
      <div class="label section-gap">Backup</div>
      <p class="small muted" style="margin:4px 0 8px">Je data staat alleen op dit toestel. ${esc(lastBackup)} ${esc(persisted)}</p>
      <button class="list-row" data-action="export"><span class="grow"><span class="name">Backup maken</span><span class="meta">Bewaar het JSON-bestand in Bestanden of iCloud</span></span></button>
      <label class="list-row" style="cursor:pointer"><span class="grow"><span class="name">Backup terugzetten</span><span class="meta">Vervangt alle huidige data</span></span>
        <input type="file" accept="application/json,.json" data-field="import" class="sr-only"></label>
      ${ui.message ? `<p class="small" role="status" style="margin-top:12px">${esc(ui.message)}</p>` : ''}
      ${versionLine()}
    </main>
  </div>`;
}

function sharedNote(ex) {
  const names = state.plans
    .filter((p) => p.exercises.some((e) => e !== ex && P.linked(ex, allExercises()).includes(e)))
    .map((p) => p.name);
  if (!names.length) return '';
  return `<p class="small muted" style="margin:8px 0 0">Staat ook in ${esc(names.join(' en '))}. Progressie en instellingen zijn gedeeld, notities niet.</p>`;
}

function exerciseSettings(id) {
  const found = findExercise(id);
  if (!found) return notFound();
  const { plan, ex } = found;
  const list = sortedExercises(plan);
  const pos = list.indexOf(ex);
  const steps = [1, 2, 2.5, 5];
  if (!steps.includes(ex.increment)) steps.push(ex.increment), steps.sort((a, b) => a - b);
  const counter = (label, field, value, min, max) => `<div class="counter"><span class="grow">${label}</span>
      ${round('−', `${label} lager`, 'counter', `data-id="${ex.id}" data-field="${field}" data-delta="-1" ${value <= min ? 'disabled' : ''}`)}
      <span class="num" aria-label="${label}: ${value}">${value}</span>
      ${round('+', `${label} hoger`, 'counter', `data-id="${ex.id}" data-field="${field}" data-delta="1" ${value >= max ? 'disabled' : ''}`)}</div>`;

  return `<div class="page">
    ${compactHeader({ title: ex.name || 'Oefening', caption: plan.name, titleId: 'ex-title' })}
    <main class="content">
      <label class="label" for="ex-name">Naam</label>
      <input id="ex-name" class="box-input" data-field="ex-name" data-id="${ex.id}" value="${esc(ex.name)}" placeholder="Naam van de oefening" autocomplete="off">
      ${sharedNote(ex)}
      <button class="list-row" data-action="go" data-to="#/oefening/${ex.id}" style="margin-top:12px"><span class="grow"><span class="name">Progressie en geschiedenis</span></span><span class="chevron">${icons.chevron}</span></button>
      <div class="field-row"><label for="ex-weight">Gewicht</label><input id="ex-weight" inputmode="decimal" data-field="ex-weight" data-id="${ex.id}" value="${ex.weight == null ? '' : esc(P.kg(ex.weight))}" placeholder="geen"><span class="muted">kg</span></div>
      ${counter('Sets', 'targetSets', ex.targetSets, 1, 10)}
      <div class="label section-gap">Repbereik</div>
      ${counter('Minimaal', 'repMin', ex.repMin, 1, ex.repMax)}
      ${counter('Maximaal', 'repMax', ex.repMax, ex.repMin, 30)}
      <div class="label section-gap">Stapgrootte</div>
      <p class="small muted" style="margin:2px 0 0">Zoveel kg gaat erbij of eraf met + en − bij het gewicht.</p>
      <div class="chips" role="group" aria-label="Stapgrootte">${steps
        .map((st) => `<button data-action="set-step" data-id="${ex.id}" data-step="${st}" aria-pressed="${st === ex.increment}">${esc(P.weightText(st))}</button>`)
        .join('')}</div>
      <label class="label section-gap" for="ex-notes" style="display:block">Notities</label>
      <textarea id="ex-notes" class="box-input" rows="2" data-field="ex-notes" data-id="${ex.id}" placeholder="Stoelhoogte, grip, ...">${esc(ex.notes)}</textarea>
      <div class="label section-gap">Volgorde in ${esc(plan.name)}</div>
      <div class="counter"><span class="grow" role="status">Plek ${pos + 1} van ${list.length}</span>
        ${round('↑', 'Eén plek omhoog', 'move-exercise', `data-id="${ex.id}" data-delta="-1" ${pos <= 0 ? 'disabled' : ''}`)}
        ${round('↓', 'Eén plek omlaag', 'move-exercise', `data-id="${ex.id}" data-delta="1" ${pos >= list.length - 1 ? 'disabled' : ''}`)}
      </div>
      <ol class="order-list" aria-label="Volgorde van de oefeningen">${list
        .map((e) => `<li${e === ex ? ' class="current" aria-current="true"' : ''}>${esc(e.name || 'Oefening')}</li>`)
        .join('')}</ol>
      <button class="text-btn danger-text section-gap" data-action="delete-exercise" data-id="${ex.id}">Oefening verwijderen</button>
    </main>
  </div>`;
}

// ---------- History ----------

function historyScreen() {
  const sessions = sessionsNewestFirst();
  const thisYear = new Date().getFullYear();
  const groups = [];
  for (const s of sessions) {
    const d = new Date(s.date);
    const title = capital(month(d)) + (d.getFullYear() === thisYear ? '' : ` ${d.getFullYear()}`);
    if (groups.at(-1)?.title === title) groups.at(-1).items.push(s);
    else groups.push({ title, items: [s] });
  }
  const body = groups
    .map(
      (g) => `<h2 class="label" style="font-weight:400;margin:16px 0 4px">${esc(g.title)}</h2>${g.items
        .map((s) => {
          const d = new Date(s.date);
          const n = s.logs.length;
          return `<button class="list-row" data-action="open-session" data-id="${s.id}" style="min-height:60px">
            <span style="width:64px;font-size:15px">${WEEKDAYS[d.getDay()]} ${d.getDate()}</span>
            <span class="grow"><span style="font-size:15px">${esc(s.planName)}</span><span class="meta">${n} ${n === 1 ? 'oefening' : 'oefeningen'}</span></span>
            ${feelingTag(s.feeling)}
            <span class="chevron">${icons.chevron}</span></button>`;
        })
        .join('')}`
    )
    .join('');
  const oldest = sessions.at(-1);
  return `<div class="page">
    ${compactHeader({ title: 'Geschiedenis' })}
    <main class="content">${oldest ? `<p class="label" style="margin:0">${sessions.length} ${sessions.length === 1 ? 'training' : 'trainingen'} sinds ${month(oldest.date)}</p>` : ''}${body || '<p class="muted small">Nog geen trainingen. Start er een vanaf het overzicht.</p>'}</main>
  </div>`;
}

function sessionScreen(id) {
  const s = state.sessions.find((x) => x.id === id);
  if (!s) return notFound();
  const logs = [...s.logs].sort((a, b) => a.order - b.order);
  const rows = logs
    .map((log, i) => {
      if (ui.editingLog === `${s.id}:${i}`) {
        const step = findExercise(log.exerciseId)?.ex.increment ?? 2.5;
        return `<section class="card" aria-label="${esc(log.exerciseName)}">
          <h2>${esc(log.exerciseName)}</h2>
          <div class="divider" style="margin-top:10px"></div>
          <div class="stepper">
            ${round('−', 'Gewicht 1 stap lager', 'log-weight', `data-id="${s.id}" data-index="${i}" data-step="${step}" data-delta="-1"`)}
            ${weightInput(log.weight, 'log-weight', `data-id="${s.id}" data-index="${i}"`)}
            ${round('+', 'Gewicht 1 stap hoger', 'log-weight', `data-id="${s.id}" data-index="${i}" data-step="${step}" data-delta="1"`)}
          </div>
          ${log.reps
            .map(
              (r, set) => `<div class="set-row"><span class="set-label">Set ${set + 1}</span>
              ${round('−', `Set ${set + 1}: 1 rep minder`, 'log-rep', `data-id="${s.id}" data-index="${i}" data-set="${set}" data-delta="-1"`)}
              <span class="reps">${r}</span>
              ${round('+', `Set ${set + 1}: 1 rep meer`, 'log-rep', `data-id="${s.id}" data-index="${i}" data-set="${set}" data-delta="1"`)}</div>`
            )
            .join('')}
          <button class="primary compact" data-action="close-log" style="margin-top:10px">Klaar</button>
        </section>`;
      }
      return `<button class="todo-row" data-action="edit-log" data-id="${s.id}" data-index="${i}" aria-label="Aanpassen: ${esc(log.exerciseName)}">
        <span class="grow" style="flex:1;display:flex;flex-direction:column;gap:1px"><span style="font-size:16px">${esc(log.exerciseName)}</span>
        <span class="small muted">${esc(P.weightText(log.weight))} · ${esc(log.reps.join(', '))}</span></span>
        <span class="chevron">${icons.pencil}</span></button>`;
    })
    .join('');
  const del = ui.askDelete
    ? `<div class="confirm" role="alert"><span>Deze training verwijderen? Dit kun je niet ongedaan maken.</span>
        <div class="actions"><button class="outline" data-action="cancel-delete">Annuleren</button><button class="danger-fill" data-action="delete-session" data-id="${s.id}">Verwijderen</button></div></div>`
    : `<button class="text-btn danger-text" data-action="ask-delete">Training verwijderen</button>`;

  return `<div class="page">
    ${compactHeader({ title: longDate(s.date), caption: s.planName })}
    <main class="content tight">${rows}</main>
    <div class="bottom">
      <div class="finish-row">
        ${feelingButton(s.feeling, 'next-session-feeling')}
        <span class="grow" role="status"><span>${feelingInfo(s.feeling).label}</span>${s.feeling === 'minder' ? '<span class="small muted">telt niet mee</span>' : ''}</span>
        ${ui.askDelete ? '' : del}
      </div>
      ${ui.askDelete ? del : ''}
    </div>
  </div>`;
}

function notFound() {
  return `<div class="page">${compactHeader({ title: 'Niet gevonden' })}
    <main class="content"><p class="muted">Dit onderdeel bestaat niet meer.</p><button class="outline" data-action="go" data-to="#/">Naar het overzicht</button></main></div>`;
}

// ---------- Routing ----------

function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] === 'training' && parts[1]) return sessionScreen(parts[1]);
  if (parts[0] === 'training') return training();
  if (parts[0] === 'oefening' && parts[1]) return exerciseProgress(parts[1]);
  if (parts[0] === 'instellingen' && parts[1] === 'oefening') return exerciseSettings(parts[2]);
  if (parts[0] === 'instellingen') return settings();
  if (parts[0] === 'geschiedenis') return historyScreen();
  return overview();
}

let lastHash = null;
function render() {
  const app = document.getElementById('app');
  const sameScreen = lastHash === location.hash;
  const scroll = window.scrollY;
  const active = document.activeElement;
  const focusKey = active && app.contains(active) ? focusSignature(active) : null;
  // Coming back from a training you opened keeps the week you were in; any other screen resets it.
  if (!sameScreen && !['', '#/'].includes(location.hash) && !/^#\/training\/./.test(location.hash)) ui.weeksBack = 0;
  app.innerHTML = route();
  setupWeeks();
  if (sameScreen) {
    window.scrollTo(0, scroll);
    if (focusKey) restoreFocus(focusKey);
  } else {
    window.scrollTo(0, 0);
    ui.editingLog = null;
    ui.askDelete = false;
    ui.askDiscard = false;
    ui.message = null;
  }
  lastHash = location.hash;
}

function focusSignature(el) {
  const keys = ['action', 'index', 'set', 'delta', 'id', 'field', 'reps', 'step', 'to'];
  return keys.map((k) => el.dataset?.[k] ?? '').join('|');
}

function restoreFocus(signature) {
  for (const el of document.querySelectorAll('#app button, #app input')) {
    if (focusSignature(el) === signature) {
      el.focus({ preventScroll: true });
      return;
    }
  }
}

// ---------- Actions ----------

const actions = {
  go: (d) => go(d.to),
  back: () => back(),
  'pick-plan': (d) => {
    state.selectedPlan = Number(d.index);
    commit();
  },
  'open-exercise': (d) => go(`#/oefening/${d.id}`),
  'open-session': (d) => go(`#/training/${d.id}`),
  start: () => {
    const plan = selectedPlan();
    if (plan) startTraining(plan);
  },
  resume: () => go('#/training'),
  'leave-training': () => go('#/'),
  'toggle-discard': () => {
    ui.askDiscard = !ui.askDiscard;
    render();
    document.querySelector('.menu button')?.focus({ preventScroll: true });
  },
  'close-discard': () => closeDiscard(),
  'discard-training': () => {
    state.draft = null;
    ui.askDiscard = false;
    S.save(state);
    go('#/');
  },
  'toggle-expand': (d) => {
    const entry = state.draft.entries[d.index];
    entry.expanded = !entry.expanded;
    commit();
  },
  'toggle-done': (d) => {
    const entry = state.draft.entries[d.index];
    entry.done = !entry.done;
    if (entry.done) {
      entry.expanded = false;
      entry.dirty = false;
    }
    commit();
    if (entry.done) playCheck(d.index);
  },
  rep: (d) => {
    const entry = state.draft.entries[d.index];
    entry.reps[d.set] = Math.min(50, Math.max(0, entry.reps[d.set] + Number(d.delta)));
    entry.dirty = true;
    commit();
  },
  weight: (d) => {
    const entry = state.draft.entries[d.index];
    const { ex } = findExercise(entry.exerciseId);
    if (Number(d.delta) < 0 && entry.weight == null) return;
    const next = (entry.weight ?? 0) + Number(d.delta) * ex.increment;
    entry.weight = Math.max(0, Math.round(next * 100) / 100);
    entry.dirty = true;
    commit();
  },
  'add-set': (d) => {
    const entry = state.draft.entries[d.index];
    entry.reps.push(entry.reps.at(-1) ?? 8);
    entry.dirty = true;
    commit();
  },
  'remove-set': (d) => {
    const entry = state.draft.entries[d.index];
    if (entry.reps.length > 1) entry.reps.pop();
    entry.dirty = true;
    commit();
  },
  'accept-in-training': (d) => {
    const entry = state.draft.entries[d.index];
    const { ex } = findExercise(entry.exerciseId);
    const s = P.suggestion(ex, sessionsFor(ex));
    if (!s) return;
    P.apply(s, ex);
    entry.weight = ex.weight;
    entry.reps = entry.reps.map(() => P.target(ex, sessionsFor(ex)));
    entry.dirty = true;
    commit();
  },
  'save-entry': (d) => {
    const entry = state.draft.entries[d.index];
    entry.done = true;
    entry.dirty = false;
    entry.expanded = false;
    commit();
    playCheck(d.index);
  },
  'next-feeling': () => {
    state.draft.feeling = nextFeeling(state.draft.feeling).value;
    commit();
    playFeeling(state.draft.feeling);
  },
  finish: () => state.draft && finishTraining(),
  'set-goal': (d) => {
    const { ex } = findExercise(d.id);
    ex.targetReps = Number(d.reps);
    syncLinked(ex);
    commit();
  },
  accept: (d) => {
    const { ex } = findExercise(d.id);
    const s = P.suggestion(ex, sessionsFor(ex));
    if (s) P.apply(s, ex);
    syncLinked(ex);
    commit();
  },
  'add-plan': () => {
    S.createPlan(state);
    state.selectedPlan = state.plans.length - 1;
    commit();
  },
  'move-plan': (d) => {
    const plans = sortedPlans();
    const plan = selectedPlan();
    const i = plans.indexOf(plan);
    const j = i + Number(d.delta);
    if (j < 0 || j >= plans.length) return;
    [plans[i], plans[j]] = [plans[j], plans[i]];
    plans.forEach((p, k) => (p.order = k));
    state.selectedPlan = j;
    commit();
  },
  'delete-plan': () => {
    const plan = selectedPlan();
    if (!plan) return;
    if (!confirm(`${plan.name} verwijderen? De oefeningen van dit schema verdwijnen. Je trainingsgeschiedenis blijft bewaard.`)) return;
    plan.exercises.forEach((ex) => handOverLogs(ex, plan.exercises));
    state.plans = state.plans.filter((p) => p !== plan);
    if (state.draft?.planId === plan.id) state.draft = null;
    state.selectedPlan = 0;
    commit();
  },
  'add-exercise': () => {
    const plan = selectedPlan();
    if (!plan) return;
    const ex = S.createExercise(plan);
    S.save(state);
    go(`#/instellingen/oefening/${ex.id}`);
  },
  counter: (d) => {
    const { ex } = findExercise(d.id);
    const v = ex[d.field] + Number(d.delta);
    if (d.field === 'targetSets') ex.targetSets = Math.min(10, Math.max(1, v));
    if (d.field === 'repMin') ex.repMin = Math.min(ex.repMax, Math.max(1, v));
    if (d.field === 'repMax') ex.repMax = Math.min(30, Math.max(ex.repMin, v));
    syncLinked(ex);
    commit();
  },
  'set-step': (d) => {
    const { ex } = findExercise(d.id);
    ex.increment = Number(d.step);
    syncLinked(ex);
    commit();
  },
  'move-exercise': (d) => {
    const { plan, ex } = findExercise(d.id);
    const list = sortedExercises(plan);
    const i = list.indexOf(ex);
    const j = i + Number(d.delta);
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    list.forEach((e, k) => (e.order = k));
    commit();
  },
  'delete-exercise': (d) => {
    const { plan, ex } = findExercise(d.id);
    if (!confirm(`${ex.name} verwijderen? Je trainingsgeschiedenis van deze oefening blijft bewaard.`)) return;
    handOverLogs(ex);
    plan.exercises = plan.exercises.filter((e) => e !== ex);
    if (state.draft) state.draft.entries = state.draft.entries.filter((e) => e.exerciseId !== ex.id);
    S.save(state);
    go('#/instellingen');
  },
  export: () => {
    const blob = new Blob([S.exportJSON(state)], { type: 'application/json' });
    const stamp = new Date().toISOString().slice(0, 10);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `jeffit-backup-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    state.lastBackup = new Date().toISOString();
    ui.message = 'Backup gemaakt. Bewaar het bestand op een veilige plek.';
    commit();
  },
  'edit-log': (d) => {
    ui.editingLog = `${d.id}:${d.index}`;
    render();
  },
  'close-log': () => {
    ui.editingLog = null;
    render();
  },
  'log-weight': (d) => {
    const log = sortedLogs(d.id)[d.index];
    if (Number(d.delta) < 0 && log.weight == null) return;
    log.weight = Math.max(0, Math.round(((log.weight ?? 0) + Number(d.delta) * Number(d.step)) * 100) / 100);
    commit();
  },
  'log-rep': (d) => {
    const log = sortedLogs(d.id)[d.index];
    log.reps[d.set] = Math.min(50, Math.max(0, log.reps[d.set] + Number(d.delta)));
    commit();
  },
  'next-session-feeling': () => {
    const s = state.sessions.find((x) => location.hash.endsWith(x.id));
    if (!s) return;
    s.feeling = nextFeeling(s.feeling).value;
    commit();
    playFeeling(s.feeling);
  },
  'ask-delete': () => {
    ui.askDelete = true;
    render();
  },
  'cancel-delete': () => {
    ui.askDelete = false;
    render();
  },
  'delete-session': (d) => {
    state.sessions = state.sessions.filter((s) => s.id !== d.id);
    S.save(state);
    back('#/geschiedenis');
  },
};

function closeDiscard() {
  ui.askDiscard = false;
  render();
  document.querySelector('[data-action="toggle-discard"]')?.focus({ preventScroll: true });
}

function sortedLogs(sessionId) {
  const s = state.sessions.find((x) => x.id === sessionId);
  return [...s.logs].sort((a, b) => a.order - b.order);
}

document.addEventListener('click', (event) => {
  const el = event.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const handler = actions[el.dataset.action];
  if (handler) {
    event.preventDefault();
    if (isTyping()) document.activeElement.blur();
    handler(el.dataset, el);
  }
});

// Tapping the weight selects it, so you can type over it. Done closes the keyboard.
document.addEventListener('focusin', (event) => {
  if (event.target.closest('.weight-input')) setTimeout(() => event.target.setSelectionRange(0, event.target.value.length), 0);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && event.target.tagName === 'INPUT') event.target.blur();
  if (event.key === 'Escape' && ui.askDiscard) closeDiscard();
});

// Text fields save while typing, without re-rendering (keeps the keyboard open).
document.addEventListener('input', (event) => {
  const el = event.target;
  const field = el.dataset?.field;
  if (!field) return;
  if (field === 'plan-name') selectedPlan().name = el.value;
  if (field === 'plan-note') selectedPlan().note = el.value;
  if (field === 'ex-name') {
    findExercise(el.dataset.id).ex.name = el.value;
    const title = document.getElementById('ex-title');
    if (title) title.textContent = el.value || 'Oefening';
  }
  if (field === 'entry-weight' || field === 'log-weight') {
    el.size = Math.max(el.value.length, 2);
    const n = parseNumber(el.value);
    if (n == null) return; // empty or not a number yet: keep the last weight
    if (field === 'log-weight') {
      sortedLogs(el.dataset.id)[el.dataset.index].weight = n;
    } else {
      const entry = state.draft.entries[el.dataset.index];
      entry.weight = n;
      entry.dirty = true;
      const box = el.closest('.entry');
      box.querySelector('.value').innerHTML = entryWeight(entry);
      box.querySelector('[data-action="save-entry"]').hidden = false;
    }
  }
  if (field === 'ex-notes') findExercise(el.dataset.id).ex.notes = el.value;
  if (field === 'ex-weight') {
    const n = parseNumber(el.value);
    if (n !== undefined) {
      const { ex } = findExercise(el.dataset.id);
      ex.weight = n;
      syncLinked(ex);
    }
  }
  saveQuietly();
});

document.addEventListener('change', async (event) => {
  const el = event.target;
  if (el.dataset?.field === 'plan-name') render();
  if (['entry-weight', 'log-weight'].includes(el.dataset?.field)) {
    // Left empty or invalid: show the weight that still counts.
    const { id, index, field } = el.dataset;
    const { weight } = field === 'log-weight' ? sortedLogs(id)[index] : state.draft.entries[index];
    el.value = weight == null ? '' : P.kg(weight);
    el.size = Math.max(el.value.length, 2);
  }
  if (el.dataset?.field === 'ex-name') {
    // Name finished: it may now match an exercise in another schema.
    P.reconcile(allExercises(), state.sessions);
    saveQuietly();
    // After the tap that ended the typing, so that tap is not lost.
    setTimeout(() => !isTyping() && render(), 50);
  }
  if (el.dataset?.field !== 'import' || !el.files?.length) return;
  try {
    const text = await el.files[0].text();
    const imported = S.importJSON(text);
    const count = imported.sessions.length;
    if (!confirm(`Backup terugzetten? Je huidige data wordt vervangen door ${count} ${count === 1 ? 'training' : 'trainingen'} uit de backup.`)) {
      el.value = '';
      return;
    }
    state = imported;
    P.reconcile(allExercises(), state.sessions);
    S.save(state);
    ui.message = 'Backup teruggezet.';
    render();
  } catch (err) {
    ui.message = `Terugzetten lukte niet: ${err.message}`;
    render();
  }
});

window.addEventListener('hashchange', render);

// ---------- Startup, offline and updates ----------

const isTyping = () => ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName);

/** Reloads when a newer version is live. The query string gets past every cache. */
async function checkForUpdate() {
  if (IS_LOCAL || isTyping()) return;
  try {
    const res = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
    const { build } = await res.json();
    if (build && build !== BUILD && !isTyping()) location.reload();
  } catch {
    /* offline */
  }
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker
    .register('sw.js')
    .then((reg) => {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {});
      });
    })
    .catch((err) => console.warn('Service worker niet geregistreerd', err));
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') checkForUpdate();
});
window.addEventListener('pageshow', checkForUpdate);
window.addEventListener('focus', checkForUpdate);
setInterval(() => {
  if (document.visibilityState === 'visible') checkForUpdate();
}, 60 * 1000);

// ---------- Pull to refresh ----------

const PULL_TRIGGER = 70;
const pullBar = document.createElement('div');
pullBar.className = 'pull';
pullBar.setAttribute('aria-hidden', 'true');
document.body.prepend(pullBar);

let pullStart = null;
let pullDistance = 0;

function setPull(distance, text) {
  pullDistance = distance;
  const app = document.getElementById('app');
  app.style.transform = distance ? `translateY(${distance}px)` : '';
  pullBar.style.height = distance ? `calc(env(safe-area-inset-top) + ${distance}px)` : '0';
  pullBar.innerHTML = text ? `<span>${esc(text)}</span>` : '';
}

function resetPull() {
  const app = document.getElementById('app');
  app.classList.add('pull-release');
  pullBar.classList.add('pull-release');
  setPull(0);
  setTimeout(() => {
    app.classList.remove('pull-release');
    pullBar.classList.remove('pull-release');
  }, 250);
}

document.addEventListener(
  'touchstart',
  (e) => {
    const { clientX: x, clientY: y } = e.touches[0];
    pullStart = window.scrollY <= 0 && e.touches.length === 1 && !isTyping() ? { x, y, vertical: false } : null;
  },
  { passive: true }
);

document.addEventListener(
  'touchmove',
  (e) => {
    if (pullStart === null) return;
    const dy = e.touches[0].clientY - pullStart.y;
    // The first few pixels decide: a sideways swipe (the week) never pulls the page down.
    if (!pullStart.vertical) {
      const dx = Math.abs(e.touches[0].clientX - pullStart.x);
      if (Math.max(dx, Math.abs(dy)) < 8) return;
      if (dx > Math.abs(dy)) {
        pullStart = null;
        return;
      }
      pullStart.vertical = true;
    }
    if (dy <= 0 || window.scrollY > 0) {
      if (pullDistance) setPull(0);
      return;
    }
    const distance = Math.min(110, dy * 0.5);
    setPull(distance, distance >= PULL_TRIGGER ? '↑ Laat los om te verversen' : '↓ Trek om te verversen');
  },
  { passive: true }
);

document.addEventListener('touchend', () => {
  if (pullStart === null) return;
  pullStart = null;
  if (pullDistance >= PULL_TRIGGER) {
    setPull(PULL_TRIGGER, 'Verversen…');
    S.save(state);
    setTimeout(() => location.reload(), 150);
  } else if (pullDistance) {
    resetPull();
  }
});

// The same exercise in two schemas shares its progression.
P.reconcile(allExercises(), state.sessions);

// Opening the app shows the schema that is up next.
state.selectedPlan = state.draft
  ? Math.max(0, sortedPlans().findIndex((p) => p.id === state.draft.planId))
  : nextPlanIndex();
S.save(state);

S.persist().then((ok) => {
  ui.persisted = ok;
  if (location.hash.startsWith('#/instellingen')) render();
});

render();
