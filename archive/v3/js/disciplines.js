// Every event: short tagline, rule chips, thumbnail, levels, controls and how a run starts.
// Formats follow the Mental Calculation World Cup 2024 rulebook, the Japan Flash Anzan
// Association's record list, the 2025 All Japan Soroban Championship rules and
// published descriptions of UCMAS and Memoriad. Full notes: PLAN.md.
import { startAnzan, flashPresenter, speechPresenter, unlockSpeech } from './anzan.js';
import { startSheet } from './sheet.js';
import { startRapid, listTable } from './rapid.js';
import {
  makeSequence, randBig, randInt, digitsHTML, fmtBig, parseIntInput, fmtSec, mmss,
  sqrtTask, randomDate, MONTHS, WEEKDAYS, esc,
} from './util.js';

export const GROUPS = [
  { id: 'anzan', title: 'Flash & listen', icon: 'bolt' },
  { id: 'worldcup', title: 'World Cup', icon: 'trophy', badge: 'official rules' },
  { id: 'training', title: 'Interview', icon: 'stopwatch' },
];

/** Sample numbers used to picture a digit count. */
export const SAMPLE = ['', '7', '47', '347', '2347', '12347', '512347', '3512347', '63512347', '863512347', '4863512347', '14863512347', '914863512347'];
const short = x => fmtSec(x).replace('.00 s', ' s');

/* ---------- results ---------- */

const anzanEntry = e => {
  const setup = `${e.d}d × ${e.n}${e.minus ? ' ±' : ''}`;
  if (e.mode === 'ladder') return `Ladder · ${setup} · ${e.bestIv ? `${fmtSec(e.bestIv)} each` : 'no correct run'}`;
  return `${e.mode === 'series' ? 'Series' : 'Practice'} · ${setup} · ${e.correct}/${e.attempted}`;
};
const pctMetric = e => (e.attempted ? Math.round((100 * e.correct) / e.attempted) : 0);
const scoreEntry = e => `Score ${e.score} · ✓ ${e.correct} ✗ ${e.wrong}`;
function scoreBest(list, key) {
  const same = list.filter(e => e.key === key);
  return same.length ? { value: String(Math.max(...same.map(e => e.score))), label: 'Best score at this setup' } : null;
}
const scoreStats = { entryText: scoreEntry, metric: e => e.score, metricLabel: 'score' };

/* ---------- task makers ---------- */

function columnTask(rows, digits, minus) {
  const { nums, total } = makeSequence({ digits, count: rows, minus });
  return {
    html: `<div class="column mono">${nums.map(n => `<div class="row"><span class="sign">${n < 0n ? '−' : ''}</span><span class="val">${digitsHTML(n)}</span></div>`).join('')}<div class="rule" aria-hidden="true"></div></div>`,
    label: `${rows} × ${digits}d`,
    answerText: fmtBig(total),
    check(str) {
      const v = parseIntInput(str);
      return { ok: v !== null && v === total, given: v === null ? str : fmtBig(v) };
    },
  };
}

function opTask(x, y, sym, answer, label) {
  return {
    html: `<div class="mult mono"><span class="factor">${digitsHTML(x)}</span><span class="times" aria-label="${label}">${sym}</span><span class="factor">${digitsHTML(y)}</span></div>`,
    label: `<span class="mono">${fmtBig(x)} ${sym} ${fmtBig(y)}</span>`,
    answerText: fmtBig(answer),
    check(str) {
      const v = parseIntInput(str);
      return { ok: v !== null && v === answer, given: v === null ? str : fmtBig(v) };
    },
  };
}
const productTask = (da, db) => { const a = randBig(da); const b = randBig(db); return opTask(a, b, '×', a * b, 'times'); };
function divisionTask() {
  let q; let d; let n;
  do { q = randBig(5); d = randBig(5); n = q * d; } while (n.toString().length !== 10);
  return opTask(n, d, '÷', q, 'divided by');
}
function rootTask(radDigits, sig) {
  const t = sqrtTask(radDigits, sig);
  return {
    html: `<div class="root mono"><span class="radical" aria-label="square root of">√</span><span class="radicand">${digitsHTML(t.n)}</span></div>`,
    label: `<span class="mono">√${fmtBig(t.n)}</span>`,
    answerText: t.answer,
    check: t.check,
  };
}

/* ---------- thumbnails (home cards) ---------- */

const paper = inner => `<span class="th-paper">${inner}</span>`;
const miniCol = rows => `<span class="mini-col mono">${rows.map(r => `<span${r.startsWith('−') ? ' class="neg"' : ''}>${r}</span>`).join('')}<b></b></span>`;

/* ---------- the events ---------- */

const WC_START = 'Neurons: on the ready, go!';
const wcRules = (time, size) => [['clock', time], ['check', '+1', 'good'], ['x', '−1', 'bad'], ['hash', size]];

const flash = {
  id: 'flash-anzan',
  group: 'anzan',
  name: 'Flash Anzan',
  native: 'フラッシュ暗算',
  tag: '3d × 15 · record pace 0.107 s',
  tagline: 'Numbers flash. Add them up.',
  steps: [['eye', 'Watch'], ['plus', 'Add'], ['keyboard', 'Answer']],
  thumb: '<span class="th-screen"><span class="mono">347</span></span>',
  preview: 'flash',
  defaults: { digits: 2, count: 30, interval: 0.5, show: 80, transition: 'inout', fadeLen: 20, minus: false, sound: 'pick', volume: 70, mode: 'practice', series: 10, color: 'warm', size: 'l', font: 'mono' },
  levels: [
    { name: 'Easy', values: { digits: 1, count: 5, interval: 1, minus: false } },
    { name: 'Medium', values: { digits: 1, count: 10, interval: 0.5, minus: false } },
    { name: 'Hard', values: { digits: 2, count: 30, interval: 0.5, minus: false } },
    { name: 'Expert', values: { digits: 3, count: 15, interval: 0.2, minus: false } },
    { name: 'Record', star: true, values: { digits: 3, count: 15, interval: 1.61 / 15, minus: false } },
  ],
  tile: v => ({ big: `${v.digits}d × ${v.count}`, small: `${short(v.interval)} each` }),
  fields: [
    { type: 'digits', key: 'digits', label: 'Digits', min: 1, max: 6 },
    { type: 'count', key: 'count', label: 'Numbers', min: 2, max: 60 },
    { type: 'speed', label: 'Speed' },
    { type: 'toggle', key: 'minus', label: 'Subtraction', icon: 'plusminus' },
    { type: 'mode', key: 'mode', label: 'Mode', options: ['practice', 'series', 'ladder'] },
    { type: 'look', label: 'Look', advanced: true },
    { type: 'sound', label: 'Sound', advanced: true },
    { type: 'color', label: 'Colour', advanced: true },
    { type: 'size', label: 'Digit size', advanced: true },
    { type: 'font', label: 'Font', advanced: true },
  ],
  summary: s => `${s.digits}d × ${s.count} · ${fmtSec(s.interval)} each${s.minus ? ' · ±' : ''}`,
  entryText: anzanEntry,
  metric: pctMetric,
  metricLabel: '% right',
  metricMax: 100,
  best(list, s) {
    const t = list.filter(e => e.d === s.digits && e.n === s.count && !!e.minus === !!s.minus).map(e => e.bestIv).filter(Boolean);
    return t.length ? { value: fmtSec(Math.min(...t)), label: `Fastest correct speed · ${s.digits}d × ${s.count}` } : null;
  },
  start(s, ctx) { startAnzan(this, s, flashPresenter(s), { ...ctx, timed: true }); },
};

const listening = {
  id: 'listening-anzan',
  group: 'anzan',
  name: 'Listening Anzan',
  native: '読上暗算',
  tag: 'read aloud · + and −',
  tagline: 'Hear the numbers. Add them up.',
  steps: [['sound', 'Listen'], ['plus', 'Add'], ['keyboard', 'Answer']],
  thumb: '<span class="th-screen"><span class="th-wave">' + '<i></i>'.repeat(7) + '</span></span>',
  preview: 'listen',
  defaults: { digits: 2, count: 10, minus: true, voice: '', rate: 1.2, gap: 0.3, mode: 'practice', series: 10 },
  levels: [
    { name: 'Easy', values: { digits: 1, count: 5, minus: false, rate: 1 } },
    { name: 'Medium', values: { digits: 2, count: 10, minus: true, rate: 1.2 } },
    { name: 'Hard', values: { digits: 3, count: 10, minus: true, rate: 1.5 } },
  ],
  tile: v => ({ big: `${v.digits}d × ${v.count}`, small: `${v.rate.toFixed(1)}× speed` }),
  fields: [
    { type: 'digits', key: 'digits', label: 'Digits', min: 1, max: 6 },
    { type: 'count', key: 'count', label: 'Numbers', min: 2, max: 30 },
    { type: 'toggle', key: 'minus', label: 'Subtraction', icon: 'plusminus' },
    { type: 'range', key: 'rate', label: 'Reading speed', icon: 'bolt', min: 0.6, max: 3, step: 0.1, format: v => `${v.toFixed(1)}×` },
    { type: 'mode', key: 'mode', label: 'Mode', options: ['practice', 'series'] },
    { type: 'voice', label: 'Voice', advanced: true },
    { type: 'range', key: 'gap', label: 'Pause', icon: 'clock', min: 0, max: 2, step: 0.1, format: v => fmtSec(v), advanced: true },
  ],
  summary: s => `${s.digits}d × ${s.count} · ${s.rate.toFixed(1)}×${s.minus ? ' · ±' : ''}`,
  entryText: anzanEntry,
  metric: pctMetric,
  metricLabel: '% right',
  metricMax: 100,
  best(list, s) {
    const same = list.filter(e => e.d === s.digits && e.n === s.count && !!e.minus === !!s.minus);
    if (!same.length) return null;
    const right = same.reduce((a, e) => a + e.correct, 0);
    const tried = same.reduce((a, e) => a + e.attempted, 0);
    return { value: `${right}/${tried}`, label: `Right at ${s.digits}d × ${s.count}` };
  },
  prepare: unlockSpeech,
  start(s, ctx) { startAnzan(this, s, speechPresenter(s), { ...ctx, timed: false }); },
};

const visual = {
  id: 'visual-anzan',
  group: 'anzan',
  name: 'Visual Anzan',
  native: '見取暗算',
  tag: '200 problems · 8 min',
  tagline: 'Add a column in your head.',
  steps: [['eye', 'Read'], ['plus', 'Add'], ['keyboard', 'Answer']],
  thumb: paper(miniCol(['23', '−14', '56', '−8'])),
  preview: 'task',
  defaults: { rows: 5, digits: 2, minus: true, minutes: 8 },
  levels: [
    { name: 'Easy', values: { rows: 4, digits: 1, minus: false, minutes: 3 } },
    { name: 'Medium', values: { rows: 5, digits: 2, minus: true, minutes: 5 } },
    { name: 'Contest', star: true, values: { rows: 6, digits: 2, minus: true, minutes: 8 } },
    { name: 'Hard', values: { rows: 8, digits: 3, minus: true, minutes: 8 } },
  ],
  tile: v => ({ big: `${v.rows} × ${v.digits}d`, small: `${v.minutes} min` }),
  fields: [
    { type: 'count', key: 'rows', label: 'Numbers', min: 2, max: 20 },
    { type: 'digits', key: 'digits', label: 'Digits', min: 1, max: 6 },
    { type: 'toggle', key: 'minus', label: 'Subtraction', icon: 'plusminus' },
    { type: 'stepper', key: 'minutes', label: 'Minutes', icon: 'clock', min: 1, max: 30 },
  ],
  key: s => `${s.rows}x${s.digits}${s.minus ? '±' : ''}/${s.minutes}`,
  summary: s => `${s.rows} × ${s.digits}d${s.minus ? ' ±' : ''} · ${s.minutes} min`,
  sample: s => columnTask(s.rows, s.digits, s.minus).html,
  clock: s => [`${s.minutes}:00`, 'as many as you can'],
  ...scoreStats,
  best(list, s) { return scoreBest(list, this.key(s)); },
  start(s, ctx) {
    startSheet(this, { total: Infinity, seconds: s.minutes * 60, key: this.key(s), scoring: 'count', make: () => columnTask(s.rows, s.digits, s.minus) }, ctx);
  },
};

const addition = {
  id: 'mcwc-addition',
  group: 'worldcup',
  name: 'Addition',
  tag: '10 × 10 digits · 7 min',
  tagline: 'Ten 10-digit numbers. One sum.',
  rules: wcRules('7:00', '10 × 10 digits'),
  badge: 'World Cup rules',
  thumb: paper(miniCol(['4190187220', '3967093178', '8567125486', '1005683165'])),
  preview: 'task',
  defaults: { tasks: 20, rows: 10, digits: 10, minutes: 7 },
  levels: [
    { name: 'World Cup', star: true, values: { rows: 10, digits: 10, minutes: 7 } },
    { name: 'Half', values: { rows: 10, digits: 5, minutes: 7 } },
    { name: 'Starter', values: { rows: 5, digits: 3, minutes: 3 } },
  ],
  tile: v => ({ big: `${v.rows} × ${v.digits}d`, small: `${v.minutes} min` }),
  fields: [
    { type: 'stepper', key: 'rows', label: 'Numbers per task', icon: 'list', min: 2, max: 15 },
    { type: 'stepper', key: 'digits', label: 'Digits', icon: 'hash', min: 1, max: 12 },
    { type: 'stepper', key: 'tasks', label: 'Tasks', icon: 'list', min: 1, max: 30 },
    { type: 'stepper', key: 'minutes', label: 'Minutes', icon: 'clock', min: 1, max: 30 },
  ],
  key: s => `${s.rows}x${s.digits}/${s.tasks}/${s.minutes}`,
  summary: s => `${s.tasks} tasks · ${s.rows} × ${s.digits}d · ${s.minutes} min`,
  sample: s => columnTask(s.rows, s.digits, false).html,
  clock: s => [`${s.minutes}:00`, `${s.tasks} tasks`],
  ...scoreStats,
  best(list, s) { return scoreBest(list, this.key(s)); },
  start(s, ctx) {
    startSheet(this, { total: s.tasks, seconds: s.minutes * 60, key: this.key(s), scoring: 'mcwc', signals: true, startText: WC_START, make: () => columnTask(s.rows, s.digits, false) }, ctx);
  },
};

const multiplication = {
  id: 'mcwc-multiplication',
  group: 'worldcup',
  name: 'Multiplication',
  tag: '8d × 8d · 10 min',
  tagline: 'Two 8-digit numbers. Full product.',
  rules: wcRules('10:00', '8 × 8 digits'),
  badge: 'World Cup rules',
  thumb: paper(miniCol(['18467941', '× 73465135'])),
  preview: 'task',
  defaults: { tasks: 20, a: 8, b: 8, minutes: 10 },
  levels: [
    { name: 'World Cup', star: true, values: { a: 8, b: 8, minutes: 10 } },
    { name: 'Medium', values: { a: 4, b: 4, minutes: 5 } },
    { name: 'Starter', values: { a: 3, b: 2, minutes: 3 } },
  ],
  tile: v => ({ big: `${v.a}d × ${v.b}d`, small: `${v.minutes} min` }),
  fields: [
    { type: 'stepper', key: 'a', label: 'First number', icon: 'hash', min: 1, max: 12 },
    { type: 'stepper', key: 'b', label: 'Second number', icon: 'hash', min: 1, max: 12 },
    { type: 'stepper', key: 'tasks', label: 'Tasks', icon: 'list', min: 1, max: 30 },
    { type: 'stepper', key: 'minutes', label: 'Minutes', icon: 'clock', min: 1, max: 30 },
  ],
  key: s => `${s.a}x${s.b}/${s.tasks}/${s.minutes}`,
  summary: s => `${s.tasks} tasks · ${s.a}d × ${s.b}d · ${s.minutes} min`,
  sample: s => productTask(s.a, s.b).html,
  clock: s => [`${s.minutes}:00`, `${s.tasks} tasks`],
  ...scoreStats,
  best(list, s) { return scoreBest(list, this.key(s)); },
  start(s, ctx) {
    startSheet(this, { total: s.tasks, seconds: s.minutes * 60, key: this.key(s), scoring: 'mcwc', signals: true, startText: WC_START, make: () => productTask(s.a, s.b) }, ctx);
  },
};

const roots = {
  id: 'square-roots',
  group: 'worldcup',
  name: 'Square roots',
  tag: '√ 6 digits · 8 digits',
  tagline: 'Square root to 8 digits, rounded.',
  rules: wcRules('10:00', '√530179 = 728.13392'),
  badge: 'World Cup rules',
  thumb: paper('<span class="mini-root mono">√<span>530179</span></span>'),
  preview: 'task',
  defaults: { tasks: 20, rad: 6, sig: 8, minutes: 10 },
  levels: [
    { name: 'World Cup', star: true, values: { rad: 6, sig: 8, minutes: 10 } },
    { name: 'Easier', values: { rad: 4, sig: 5, minutes: 5 } },
    { name: 'Longer', values: { rad: 8, sig: 10, minutes: 10 } },
  ],
  tile: v => ({ big: `√ ${v.rad}d`, small: `${v.sig} digits · ${v.minutes} min` }),
  fields: [
    { type: 'stepper', key: 'rad', label: 'Digits under √', icon: 'root', min: 2, max: 12 },
    { type: 'stepper', key: 'sig', label: 'Answer digits', icon: 'hash', min: 3, max: 14 },
    { type: 'stepper', key: 'tasks', label: 'Tasks', icon: 'list', min: 1, max: 30 },
    { type: 'stepper', key: 'minutes', label: 'Minutes', icon: 'clock', min: 1, max: 30 },
  ],
  key: s => `${s.rad}/${s.sig}/${s.tasks}/${s.minutes}`,
  summary: s => `${s.tasks} tasks · √ ${s.rad}d → ${s.sig} digits · ${s.minutes} min`,
  sample: s => rootTask(s.rad, Math.max(s.sig, Math.ceil(s.rad / 2))).html,
  clock: s => [`${s.minutes}:00`, `${s.tasks} tasks`],
  ...scoreStats,
  best(list, s) { return scoreBest(list, this.key(s)); },
  start(s, ctx) {
    const sig = Math.max(s.sig, Math.ceil(s.rad / 2));
    startSheet(this, {
      total: s.tasks, seconds: s.minutes * 60, key: this.key(s), scoring: 'mcwc', signals: true, startText: WC_START,
      inputMode: 'decimal', placeholder: 'e.g. 728.13392', hint: `${sig} digits, last one rounded.`,
      make: () => rootTask(s.rad, sig),
    }, ctx);
  },
};

const calendar = {
  id: 'calendar-dates',
  group: 'worldcup',
  name: 'Calendar dates',
  tag: '1600–2100 · 1 min',
  tagline: 'Which weekday was it?',
  rules: [['clock', '1:00'], ['calendar', '1600–2100'], ['keyboard', '1–7 = Mon–Sun'], ['x', 'stops at 2nd ✗', 'bad']],
  badge: 'World Cup rules',
  thumb: paper(`<span class="mini-cal"><span class="mono">08-12-1721</span><span class="mini-days">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x, i) => `<i${i === 0 ? ' class="on"' : ''}>${x}</i>`).join('')}</span></span>`),
  preview: 'calendar',
  defaults: { from: 1600, to: 2100, seconds: '60', dateFormat: 'numeric', feedback: true },
  levels: [
    { name: 'World Cup', star: true, values: { from: 1600, to: 2100, seconds: '60' } },
    { name: 'Modern', values: { from: 2000, to: 2099, seconds: '60' } },
    { name: 'Marathon', values: { from: 1600, to: 2100, seconds: '300' } },
  ],
  tile: v => ({ big: `${v.from}–${String(v.to).slice(-2)}`, small: mmss(Number(v.seconds)) }),
  fields: [
    { type: 'stepper', key: 'from', label: 'From', icon: 'calendar', min: 1583, max: 9999 },
    { type: 'stepper', key: 'to', label: 'To', icon: 'calendar', min: 1583, max: 9999 },
    { type: 'seg', key: 'dateFormat', label: 'Date', icon: 'eye', options: [['numeric', '08-12-1721'], ['words', '8 Dec 1721']] },
    { type: 'seg', key: 'seconds', label: 'Time', icon: 'clock', options: [['60', '1:00'], ['120', '2:00'], ['300', '5:00']] },
    { type: 'toggle', key: 'feedback', label: 'Show ✓ / ✗', icon: 'check' },
  ],
  key: s => `${Math.min(s.from, s.to)}-${Math.max(s.from, s.to)}/${s.seconds}`,
  summary: s => `${Math.min(s.from, s.to)}–${Math.max(s.from, s.to)} · ${mmss(Number(s.seconds))}`,
  ...scoreStats,
  entryText: e => `Score ${e.score} · ✓ ${e.correct} ✗ ${e.wrong}`,
  best(list, s) { return scoreBest(list, this.key(s)); },
  dateText(s, d) {
    return s.dateFormat === 'numeric' ? `${String(d.d).padStart(2, '0')}-${String(d.m + 1).padStart(2, '0')}-${d.y}` : `${d.d} ${MONTHS[d.m].slice(0, 3)} ${d.y}`;
  },
  start(s, ctx) {
    const y0 = Math.min(s.from, s.to);
    const y1 = Math.max(s.from, s.to);
    const self = this;
    startRapid(this, {
      seconds: Number(s.seconds), input: 'weekday', feedback: s.feedback, key: this.key(s), startText: WC_START,
      make() {
        const d = randomDate(y0, y1);
        return { html: `<p class="date mono">${self.dateText(s, d)}</p>`, answer: d.wd, label: `${d.d} ${MONTHS[d.m]} ${d.y}`, answerText: WEEKDAYS[d.wd] };
      },
      score(log) {
        let mistakes = 0;
        let score = 0;
        for (const r of log) {
          if (r.ok) score++;
          else if (++mistakes === 2) break;
        }
        const right = log.filter(r => r.ok).length;
        const misses = log.map((r, i) => ({ r, i })).filter(({ r }) => !r.ok);
        return {
          score,
          line: `<span class="score-split"><span class="ok">✓ ${right}</span><span class="bad">✗ ${log.length - right}</span><span class="muted">counted until the 2nd ✗</span></span>`,
          extra: listTable(misses.map(({ r, i }) => ({ cls: 'is-bad', cells: [i + 1, r.q.label, WEEKDAYS[r.given], r.q.answerText] })), ['#', 'Date', 'You', 'Answer']),
        };
      },
    }, ctx);
  },
};

const division = {
  id: 'exact-division',
  group: 'worldcup',
  name: 'Exact division',
  tag: '10d ÷ 5d · Memoriad',
  tagline: '10 digits ÷ 5 digits. Always exact.',
  rules: [['clock', '10:00'], ['check', '+1', 'good'], ['x', '−1', 'bad'], ['divide', '10d ÷ 5d = 5d']],
  badge: 'Memoriad event',
  thumb: paper(miniCol(['4647228075', '÷ 80775'])),
  preview: 'task',
  defaults: { tasks: 20, minutes: 10 },
  levels: [
    { name: '10 minutes', values: { minutes: 10 } },
    { name: '5 minutes', values: { minutes: 5 } },
  ],
  tile: v => ({ big: `${v.minutes}:00`, small: '10d ÷ 5d' }),
  fields: [
    { type: 'stepper', key: 'tasks', label: 'Tasks', icon: 'list', min: 1, max: 30 },
    { type: 'stepper', key: 'minutes', label: 'Minutes', icon: 'clock', min: 1, max: 30 },
  ],
  key: s => `${s.tasks}/${s.minutes}`,
  summary: s => `${s.tasks} tasks · ${s.minutes} min`,
  sample: () => divisionTask().html,
  clock: s => [`${s.minutes}:00`, `${s.tasks} tasks`],
  ...scoreStats,
  best(list, s) { return scoreBest(list, this.key(s)); },
  start(s, ctx) {
    startSheet(this, { total: s.tasks, seconds: s.minutes * 60, key: this.key(s), scoring: 'mcwc', signals: true, make: divisionTask }, ctx);
  },
};

const OPS = [['add', '+'], ['sub', '−'], ['mul', '×'], ['div', '÷']];
const opsText = v => OPS.filter(([k]) => v[k]).map(([, c]) => c).join(' ');

function sprintQuestion(ops) {
  const op = ops[randInt(0, ops.length - 1)];
  const x = randInt(2, op === 'add' || op === 'sub' ? 100 : 12);
  const y = randInt(2, 100);
  if (op === 'add') return { a: x, b: y, sym: '+', ans: x + y };
  if (op === 'sub') return { a: x + y, b: x, sym: '−', ans: y };
  if (op === 'mul') return { a: x, b: y, sym: '×', ans: x * y };
  return { a: x * y, b: x, sym: '÷', ans: y };
}

const sprint = {
  id: 'interview-sprint',
  group: 'training',
  name: 'Interview sprint',
  tag: '2 min · + − × ÷',
  tagline: 'Fast mixed sums. No Enter key.',
  rules: [['clock', '2:00'], ['hash', '+ − × ÷'], ['bolt', 'next appears when right']],
  thumb: paper('<span class="mini-expr mono">12 × 7</span>'),
  preview: 'sprint',
  defaults: { seconds: '120', add: true, sub: true, mul: true, div: true },
  levels: [
    { name: 'All four', values: { seconds: '120', add: true, sub: true, mul: true, div: true } },
    { name: 'Times tables', values: { seconds: '120', add: false, sub: false, mul: true, div: true } },
    { name: 'Long round', values: { seconds: '480', add: true, sub: true, mul: true, div: true } },
  ],
  tile: v => ({ big: mmss(Number(v.seconds)), small: opsText(v) }),
  fields: [
    { type: 'checks', label: 'Operations', icon: 'hash', options: OPS.map(([k, c]) => [k, c]) },
    { type: 'seg', key: 'seconds', label: 'Time', icon: 'clock', options: [['60', '1:00'], ['120', '2:00'], ['300', '5:00'], ['480', '8:00']] },
  ],
  key: s => `${OPS.filter(([k]) => s[k]).map(([k]) => k).join('')}/${s.seconds}`,
  summary: s => `${mmss(Number(s.seconds))} · ${opsText(s)}`,
  ...scoreStats,
  entryText: e => `Score ${e.score} in ${mmss(e.seconds)}`,
  best(list, s) { return scoreBest(list, this.key(s)); },
  question: s => sprintQuestion(OPS.map(([k]) => k).filter(k => s[k])),
  start(s, ctx) {
    const ops = OPS.map(([k]) => k).filter(k => s[k]);
    if (!ops.length) ops.push('add');
    startRapid(this, {
      seconds: Number(s.seconds), input: 'number', feedback: false, key: this.key(s),
      make() {
        const q = sprintQuestion(ops);
        return { html: `<p class="expr mono">${q.a} ${q.sym} ${q.b}</p>`, answer: BigInt(q.ans), label: `${q.a} ${q.sym} ${q.b} = ${q.ans}`, answerText: String(q.ans) };
      },
      score(log) {
        const slow = [...log].sort((x, y) => y.ms - x.ms).slice(0, 5);
        const avg = log.length ? log.reduce((t, r) => t + r.ms, 0) / log.length / 1000 : 0;
        return {
          score: log.length,
          line: log.length ? `solved · ${fmtSec(avg)} each` : 'solved',
          extra: slow.length ? `<h3 class="results-title">Slowest</h3>${listTable(slow.map(r => ({ cells: [`<span class="mono">${esc(r.q.label)}</span>`, fmtSec(r.ms / 1000)] })), ['Problem', 'Time'])}` : '',
        };
      },
    }, ctx);
  },
};

export const DISCIPLINES = [flash, listening, visual, addition, multiplication, roots, calendar, division, sprint];
export const WORLD_CUP_EVENTS = { calendar, addition, multiplication, roots };
export const byId = id => DISCIPLINES.find(d => d.id === id);
export { WEEKDAYS };
