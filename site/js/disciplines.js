// Every event: tagline, rule chips, thumbnail, controls, presets and how a run starts.
// Formats follow the Mental Calculation World Cup 2024 rulebook, the Japan Flash Anzan
// Association's record list, the 2025 All Japan Soroban Championship rules and
// published descriptions of UCMAS and Memoriad. Full notes: PLAN.md.
import { startAnzan, flashPresenter, speechPresenter, unlockSpeech } from './anzan.js';
import { startSheet } from './sheet.js';
import { startRapid, listTable } from './rapid.js';
import { startTug, tugThumbSVG } from './tug.js';
import {
  makeSequence, randBig, randInt, digitsHTML, fmtBig, parseIntInput, fmtSec, mmss,
  sqrtTask, randomDate, esc,
} from './util.js';
import { t, tn, weekdayName, dateWords } from './i18n.js';

export const GROUPS = [
  { id: 'anzan', title: t('Flash & listen'), icon: 'bolt' },
  { id: 'worldcup', title: t('World Cup'), icon: 'trophy', badge: t('official rules') },
  { id: 'training', title: t('Interview & multiplayer'), icon: 'stopwatch' },
];

/** Sample numbers used to picture a digit count. */
export const SAMPLE = ['', '7', '47', '347', '2347', '12347', '512347', '3512347', '63512347', '863512347', '4863512347', '14863512347', '914863512347'];
/** "3d" (3-digit) in the interface language. */
export const dd = n => t('{n}d', { n });

/* ---------- results ---------- */

const anzanEntry = e => {
  const setup = `${dd(e.d)} × ${e.n}${e.minus ? ' ±' : ''}`;
  if (e.mode === 'ladder') return `${t('Speed ladder')} · ${setup} · ${e.bestIv ? t('{s} each', { s: fmtSec(e.bestIv) }) : t('no correct run')}`;
  return `${e.mode === 'series' ? t('Series') : t('Practice')} · ${setup} · ${e.correct}/${e.attempted}`;
};
const pctMetric = e => (e.attempted ? Math.round((100 * e.correct) / e.attempted) : 0);
const scoreEntry = e => t('Score {s} · ✓ {c} ✗ {w}', { s: e.score, c: e.correct, w: e.wrong });
function scoreBest(list, key) {
  const same = list.filter(e => e.key === key);
  return same.length ? { value: String(Math.max(...same.map(e => e.score))), label: t('Best score at this setup') } : null;
}
const scoreStats = { entryText: scoreEntry, metric: e => e.score, metricLabel: t('score') };

/* ---------- shared controls ---------- */

const numF = (key, label, icon, min, max, extra = {}) => ({ type: 'num', key, label, icon, min, max, slider: 'linear', ...extra });
const tasksF = (max = 40) => numF('tasks', t('Tasks'), 'list', 1, max);
const minutesF = () => numF('minutes', t('Minutes'), 'clock', 1, 30);
const minusF = () => ({ type: 'toggle', key: 'minus', label: t('Subtraction'), icon: 'plusminus' });
/** How a two-number task is written: one above the other (as on the World Cup sheet) or in one row. */
const layoutF = () => ({ type: 'seg', key: 'layout', label: t('Layout'), icon: 'eye', options: [['stack', t('One above another')], ['row', t('One row')]] });

/* ---------- task makers ---------- */

function columnTask(rows, digits, minus) {
  const { nums, total } = makeSequence({ digits, count: rows, minus });
  return {
    html: `<div class="column mono">${nums.map(n => `<div class="row"><span class="sign">${n < 0n ? '−' : ''}</span><span class="val">${digitsHTML(n)}</span></div>`).join('')}<div class="rule" aria-hidden="true"></div></div>`,
    label: `${rows} × ${dd(digits)}`,
    answerText: fmtBig(total),
    check(str) {
      const v = parseIntInput(str);
      return { ok: v !== null && v === total, given: v === null ? str : fmtBig(v) };
    },
  };
}

function opTask(x, y, sym, answer, label, layout = 'stack') {
  return {
    html: layout === 'row'
      ? `<div class="mult mono"><span class="factor">${digitsHTML(x)}</span><span class="times" aria-label="${label}">${sym}</span><span class="factor">${digitsHTML(y)}</span></div>`
      : `<div class="column mono op-stack"><div class="row"><span class="sign"></span><span class="val">${digitsHTML(x)}</span></div><div class="row"><span class="sign op" aria-label="${label}">${sym}</span><span class="val">${digitsHTML(y)}</span></div><div class="rule" aria-hidden="true"></div></div>`,
    label: `<span class="mono">${fmtBig(x)} ${sym} ${fmtBig(y)}</span>`,
    answerText: fmtBig(answer),
    check(str) {
      const v = parseIntInput(str);
      return { ok: v !== null && v === answer, given: v === null ? str : fmtBig(v) };
    },
  };
}
const productTask = (da, db, layout) => { const a = randBig(da); const b = randBig(db); return opTask(a, b, '×', a * b, t('times'), layout); };
function divisionTask(layout) {
  let q; let d; let n;
  do { q = randBig(5); d = randBig(5); n = q * d; } while (n.toString().length !== 10);
  return opTask(n, d, '÷', q, t('divided by'), layout);
}
function rootTask(radDigits, sig) {
  const tk = sqrtTask(radDigits, sig);
  return {
    html: `<div class="root mono">${radical(digitsHTML(tk.n), t('square root of {n}', { n: tk.n }))}</div>`,
    label: `<span class="mono">√${fmtBig(tk.n)}</span>`,
    answerText: tk.answer,
    check: tk.check,
  };
}

/* ---------- thumbnails (home cards) ---------- */

const paper = inner => `<span class="th-paper">${inner}</span>`;
/** A square-root sign whose tick joins the bar over the number. */
export const radical = (inner, label = '') => `<span class="rad"${label ? ` role="img" aria-label="${label}"` : ''}><svg class="rad-sign" viewBox="0 0 32 100" preserveAspectRatio="none" aria-hidden="true"><path d="M1 64 L9 56 L17 97 L30 3 L33 3"/></svg><span class="rad-body">${inner}</span></span>`;
const miniCol = rows => `<span class="mini-col mono">${rows.map(r => `<span${r.startsWith('−') ? ' class="neg"' : ''}>${r}</span>`).join('')}<b></b></span>`;

/* ---------- the events ---------- */

const WC_START = t('Neurons: on the ready, go!');
const wcRules = (time, size) => [['clock', time], ['check', '+1', 'good'], ['x', '−1', 'bad'], ['hash', size]];

const flash = {
  id: 'flash-anzan',
  group: 'anzan',
  name: t('Flash Anzan'),
  native: 'フラッシュ暗算',
  tag: t('3d × 15 · record pace 0.107 s'),
  tagline: t('Numbers flash. Add them up.'),
  steps: [['eye', t('Watch')], ['plus', t('Add')], ['keyboard', t('Answer')]],
  thumb: '<span class="th-screen"><span class="mono">347</span></span>',
  /** Card picture follows the chosen colour: graph paper for Grid, a plain screen otherwise. */
  thumbFor: s => (s.color === 'grid' ? paper('<span class="mini-flash mono">347</span>') : '<span class="th-screen"><span class="mono">347</span></span>'),
  preview: 'flash',
  defaults: { digits: 1, count: 10, interval: 0.8, show: 80, transition: 'inout', fadeLen: 20, minus: false, sound: 'wood', volume: 70, mode: 'series', series: 5, color: 'grid', size: 'l', font: 'mono' },
  presetsTitle: t('World records'),
  presets: [
    { name: 'Guinness · 2024', star: true, values: { digits: 3, count: 15, interval: 1.61 / 15 } },
    { name: 'Guinness · 2025', star: true, values: { digits: 3, count: 30, interval: 3.3 / 30 } },
    { name: t('Championship · {y}', { y: 2019 }), values: { digits: 3, count: 15, interval: 1.64 / 15 } },
    { name: t('Championship · {y}', { y: 2012 }), values: { digits: 3, count: 15, interval: 1.7 / 15 } },
    { name: t('Championship · {y}', { y: 2010 }), values: { digits: 3, count: 15, interval: 1.83 / 15 } },
  ],
  tile: v => ({ big: fmtSec(v.interval), small: `${v.count} × ${dd(v.digits)}` }),
  fields: [
    numF('digits', t('Digits'), 'hash', 1, 6, { example: v => SAMPLE[v] }),
    numF('count', t('Numbers'), 'list', 2, 60),
    { type: 'num', key: 'interval', label: t('Speed'), icon: 'clock', min: 0.05, max: 10, step: 0.1, decimals: 3, slider: 'log', sliderMin: 0.05, sliderMax: 2.5, unit: t('s per number'), ends: [t('fast'), t('slow')], grid: true },
    minusF(),
    { type: 'mode', key: 'mode', label: t('Mode'), options: ['practice', 'series', 'ladder'] },
    { type: 'look', label: t('Look'), advanced: true },
    { type: 'sound', label: t('Sound'), advanced: true },
    { type: 'color', label: t('Colour'), advanced: true },
    { type: 'size', label: t('Digit size'), advanced: true },
    { type: 'font', label: t('Font'), advanced: true },
  ],
  summary: s => t('{d} × {n} · {s} each', { d: dd(s.digits), n: s.count, s: fmtSec(s.interval) }) + (s.minus ? ' · ±' : ''),
  entryText: anzanEntry,
  metric: pctMetric,
  metricLabel: t('% right'),
  metricMax: 100,
  best(list, s) {
    const v = list.filter(e => e.d === s.digits && e.n === s.count && !!e.minus === !!s.minus).map(e => e.bestIv).filter(Boolean);
    return v.length ? { value: fmtSec(Math.min(...v)), label: t('Fastest correct speed · {d} × {n}', { d: dd(s.digits), n: s.count }) } : null;
  },
  start(s, ctx) { startAnzan(this, s, flashPresenter(s), { ...ctx, timed: true }); },
};

const listening = {
  id: 'listening-anzan',
  group: 'anzan',
  name: t('Listening Anzan'),
  native: '読上暗算',
  tag: t('read aloud · + and −'),
  tagline: t('Hear the numbers. Add them up.'),
  steps: [['sound', t('Listen')], ['plus', t('Add')], ['keyboard', t('Answer')]],
  thumb: `<span class="th-screen"><span class="th-wave">${'<i></i>'.repeat(7)}</span></span>`,
  preview: 'listen',
  defaults: { digits: 2, count: 10, minus: true, voice: '', rate: 1.2, gap: 0.3, mode: 'practice', series: 10 },
  presets: [
    { name: t('Easy'), values: { digits: 1, count: 5, minus: false, rate: 1 } },
    { name: t('Medium'), values: { digits: 2, count: 10, minus: true, rate: 1.2 } },
    { name: t('Hard'), values: { digits: 3, count: 10, minus: true, rate: 1.5 } },
  ],
  tile: v => ({ big: `${dd(v.digits)} × ${v.count}`, small: `${v.rate.toFixed(1)}×` }),
  fields: [
    numF('digits', t('Digits'), 'hash', 1, 6, { example: v => SAMPLE[v] }),
    numF('count', t('Numbers'), 'list', 2, 30),
    numF('rate', t('Reading speed'), 'bolt', 0.6, 3, { step: 0.1, decimals: 1, unit: '×' }),
    minusF(),
    { type: 'mode', key: 'mode', label: t('Mode'), options: ['practice', 'series'] },
    { type: 'voice', label: t('Voice'), advanced: true },
    numF('gap', t('Pause'), 'clock', 0, 2, { step: 0.1, decimals: 1, unit: t('s'), advanced: true }),
  ],
  summary: s => `${dd(s.digits)} × ${s.count} · ${s.rate.toFixed(1)}×${s.minus ? ' · ±' : ''}`,
  entryText: anzanEntry,
  metric: pctMetric,
  metricLabel: t('% right'),
  metricMax: 100,
  best(list, s) {
    const same = list.filter(e => e.d === s.digits && e.n === s.count && !!e.minus === !!s.minus);
    if (!same.length) return null;
    const right = same.reduce((a, e) => a + e.correct, 0);
    const tried = same.reduce((a, e) => a + e.attempted, 0);
    return { value: `${right}/${tried}`, label: t('Right at {d} × {n}', { d: dd(s.digits), n: s.count }) };
  },
  prepare: unlockSpeech,
  start(s, ctx) { startAnzan(this, s, speechPresenter(s), { ...ctx, timed: false }); },
};

const visual = {
  id: 'visual-anzan',
  group: 'anzan',
  name: t('Visual Anzan'),
  native: '見取暗算',
  tag: t('200 problems · 8 min'),
  tagline: t('Add a column in your head.'),
  steps: [['eye', t('Read')], ['plus', t('Add')], ['keyboard', t('Answer')]],
  thumb: paper(miniCol(['23', '−14', '56', '−8'])),
  preview: 'task',
  defaults: { rows: 5, digits: 2, minus: true, minutes: 8 },
  presets: [
    { name: t('Easy'), values: { rows: 4, digits: 1, minus: false, minutes: 3 } },
    { name: t('Medium'), values: { rows: 5, digits: 2, minus: true, minutes: 5 } },
    { name: t('Contest'), star: true, values: { rows: 6, digits: 2, minus: true, minutes: 8 } },
    { name: t('Hard'), values: { rows: 8, digits: 3, minus: true, minutes: 8 } },
  ],
  tile: v => ({ big: `${v.rows} × ${dd(v.digits)}`, small: t('{n} min', { n: v.minutes }) }),
  fields: [
    numF('rows', t('Numbers'), 'list', 2, 20),
    numF('digits', t('Digits'), 'hash', 1, 6, { example: v => SAMPLE[v] }),
    minutesF(),
    minusF(),
  ],
  key: s => `${s.rows}x${s.digits}${s.minus ? '±' : ''}/${s.minutes}`,
  summary: s => `${s.rows} × ${dd(s.digits)}${s.minus ? ' ±' : ''} · ${t('{n} min', { n: s.minutes })}`,
  sample: s => columnTask(s.rows, s.digits, s.minus).html,
  clock: s => [`${s.minutes}:00`, t('as many as you can')],
  ...scoreStats,
  best(list, s) { return scoreBest(list, this.key(s)); },
  start(s, ctx) {
    startSheet(this, { total: Infinity, seconds: s.minutes * 60, key: this.key(s), scoring: 'count', make: () => columnTask(s.rows, s.digits, s.minus) }, ctx);
  },
};

const addition = {
  id: 'mcwc-addition',
  group: 'worldcup',
  name: t('Addition'),
  tag: t('10 × 10 digits · 7 min'),
  tagline: t('Ten 10-digit numbers. One sum.'),
  rules: wcRules('7:00', t('10 × 10 digits')),
  badge: t('World Cup rules'),
  thumb: paper(miniCol(['4190187220', '3967093178', '8567125486', '1005683165'])),
  preview: 'task',
  defaults: { tasks: 20, rows: 10, digits: 10, minutes: 7 },
  presets: [
    { name: t('World Cup'), star: true, values: { rows: 10, digits: 10, minutes: 7 } },
    { name: t('Half'), values: { rows: 10, digits: 5, minutes: 7 } },
    { name: t('Starter'), values: { rows: 5, digits: 3, minutes: 3 } },
  ],
  tile: v => ({ big: `${v.rows} × ${dd(v.digits)}`, small: t('{n} min', { n: v.minutes }) }),
  fields: [
    numF('rows', t('Numbers per task'), 'list', 2, 15),
    numF('digits', t('Digits'), 'hash', 1, 12),
    tasksF(),
    minutesF(),
  ],
  key: s => `${s.rows}x${s.digits}/${s.tasks}/${s.minutes}`,
  summary: s => `${tn(s.tasks, 'task')} · ${s.rows} × ${dd(s.digits)} · ${t('{n} min', { n: s.minutes })}`,
  sample: s => columnTask(s.rows, s.digits, false).html,
  clock: s => [`${s.minutes}:00`, tn(s.tasks, 'task')],
  ...scoreStats,
  best(list, s) { return scoreBest(list, this.key(s)); },
  start(s, ctx) {
    startSheet(this, { total: s.tasks, seconds: s.minutes * 60, key: this.key(s), scoring: 'mcwc', signals: true, startText: WC_START, make: () => columnTask(s.rows, s.digits, false) }, ctx);
  },
};

const multiplication = {
  id: 'mcwc-multiplication',
  group: 'worldcup',
  name: t('Multiplication'),
  tag: t('8d × 8d · 10 min'),
  tagline: t('Two 8-digit numbers. Full product.'),
  rules: wcRules('10:00', t('8 × 8 digits')),
  badge: t('World Cup rules'),
  thumb: paper(miniCol(['18467941', '× 73465135'])),
  preview: 'task',
  defaults: { tasks: 20, a: 8, b: 8, minutes: 10, layout: 'stack' },
  presets: [
    { name: t('World Cup'), star: true, values: { a: 8, b: 8, minutes: 10 } },
    { name: t('Medium'), values: { a: 4, b: 4, minutes: 5 } },
    { name: t('Starter'), values: { a: 3, b: 2, minutes: 3 } },
  ],
  tile: v => ({ big: `${dd(v.a)} × ${dd(v.b)}`, small: t('{n} min', { n: v.minutes }) }),
  fields: [
    numF('a', t('First number'), 'hash', 1, 12),
    numF('b', t('Second number'), 'hash', 1, 12),
    tasksF(),
    minutesF(),
    layoutF(),
  ],
  key: s => `${s.a}x${s.b}/${s.tasks}/${s.minutes}`,
  summary: s => `${tn(s.tasks, 'task')} · ${dd(s.a)} × ${dd(s.b)} · ${t('{n} min', { n: s.minutes })}`,
  sample: s => productTask(s.a, s.b, s.layout).html,
  clock: s => [`${s.minutes}:00`, tn(s.tasks, 'task')],
  ...scoreStats,
  best(list, s) { return scoreBest(list, this.key(s)); },
  start(s, ctx) {
    startSheet(this, { total: s.tasks, seconds: s.minutes * 60, key: this.key(s), scoring: 'mcwc', signals: true, startText: WC_START, make: () => productTask(s.a, s.b, s.layout) }, ctx);
  },
};

const roots = {
  id: 'square-roots',
  group: 'worldcup',
  name: t('Square roots'),
  tag: t('√ 6 digits · 8 digits'),
  tagline: t('Square root to 8 digits, rounded.'),
  rules: wcRules('10:00', '√530179 = 728.13392'),
  badge: t('World Cup rules'),
  thumb: paper(`<span class="mini-root mono">${radical('530179')}</span>`),
  preview: 'task',
  defaults: { tasks: 20, rad: 6, sig: 8, minutes: 10 },
  presets: [
    { name: t('World Cup'), star: true, values: { rad: 6, sig: 8, minutes: 10 } },
    { name: t('Easier'), values: { rad: 4, sig: 5, minutes: 5 } },
    { name: t('Longer'), values: { rad: 8, sig: 10, minutes: 10 } },
  ],
  tile: v => ({ big: `√ ${dd(v.rad)}`, small: `${v.sig} · ${t('{n} min', { n: v.minutes })}` }),
  fields: [
    numF('rad', t('Digits under √'), 'root', 2, 12),
    numF('sig', t('Answer digits'), 'hash', 3, 14),
    tasksF(100),
    minutesF(),
  ],
  key: s => `${s.rad}/${s.sig}/${s.tasks}/${s.minutes}`,
  summary: s => `${tn(s.tasks, 'task')} · √ ${dd(s.rad)} → ${s.sig} · ${t('{n} min', { n: s.minutes })}`,
  sample: s => rootTask(s.rad, Math.max(s.sig, Math.ceil(s.rad / 2))).html,
  clock: s => [`${s.minutes}:00`, tn(s.tasks, 'task')],
  ...scoreStats,
  best(list, s) { return scoreBest(list, this.key(s)); },
  start(s, ctx) {
    const sig = Math.max(s.sig, Math.ceil(s.rad / 2));
    startSheet(this, {
      total: s.tasks, seconds: s.minutes * 60, key: this.key(s), scoring: 'mcwc', signals: true, startText: WC_START,
      inputMode: 'decimal', placeholder: '728.13392', hint: t('{n} digits, last one rounded.', { n: sig }),
      make: () => rootTask(s.rad, sig),
    }, ctx);
  },
};

const calendar = {
  id: 'calendar-dates',
  group: 'worldcup',
  name: t('Calendar dates'),
  tag: t('1600–2100 · 1 min'),
  tagline: t('Which weekday was it?'),
  rules: [['clock', '1:00'], ['calendar', '1600–2100'], ['keyboard', t('1–7 = Mon–Sun')], ['x', t('stops at 2nd ✗'), 'bad']],
  badge: t('World Cup rules'),
  thumb: paper(`<span class="mini-cal"><span class="mono">08-12-1721</span><span class="mini-days">${[1, 2, 3, 4, 5, 6, 0].map((wd, i) => `<i${i === 0 ? ' class="on"' : ''}>${weekdayName(wd, 'narrow')}</i>`).join('')}</span></span>`),
  preview: 'calendar',
  defaults: { from: 1600, to: 2100, seconds: '60', dateFormat: 'numeric', feedback: true },
  presets: [
    { name: t('World Cup'), star: true, values: { from: 1600, to: 2100, seconds: '60' } },
    { name: t('Modern'), values: { from: 2000, to: 2099, seconds: '60' } },
    { name: t('Marathon'), values: { from: 1600, to: 2100, seconds: '300' } },
  ],
  tile: v => ({ big: `${v.from}–${String(v.to).slice(-2)}`, small: mmss(Number(v.seconds)) }),
  fields: [
    numF('from', t('From'), 'calendar', 1583, 9999, { slider: false }),
    numF('to', t('To'), 'calendar', 1583, 9999, { slider: false }),
    { type: 'seg', key: 'seconds', label: t('Time'), icon: 'clock', options: [['60', '1:00'], ['120', '2:00'], ['300', '5:00']] },
    { type: 'toggle', key: 'feedback', label: t('Show ✓ / ✗'), icon: 'check' },
    { type: 'seg', key: 'dateFormat', label: t('Date'), icon: 'eye', options: [['numeric', '08-12-1721'], ['words', dateWords(1721, 11, 8)]], advanced: true },
  ],
  key: s => `${Math.min(s.from, s.to)}-${Math.max(s.from, s.to)}/${s.seconds}`,
  summary: s => `${Math.min(s.from, s.to)}–${Math.max(s.from, s.to)} · ${mmss(Number(s.seconds))}`,
  ...scoreStats,
  best(list, s) { return scoreBest(list, this.key(s)); },
  dateText(s, d) {
    return s.dateFormat === 'numeric' ? `${String(d.d).padStart(2, '0')}-${String(d.m + 1).padStart(2, '0')}-${d.y}` : dateWords(d.y, d.m, d.d);
  },
  start(s, ctx) {
    const y0 = Math.min(s.from, s.to);
    const y1 = Math.max(s.from, s.to);
    const self = this;
    startRapid(this, {
      seconds: Number(s.seconds), input: 'weekday', feedback: s.feedback, key: this.key(s), startText: WC_START,
      make() {
        const d = randomDate(y0, y1);
        return { html: `<p class="date mono">${self.dateText(s, d)}</p>`, answer: d.wd, label: dateWords(d.y, d.m, d.d), answerText: weekdayName(d.wd) };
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
          line: `<span class="score-split"><span class="ok">✓ ${right}</span><span class="bad">✗ ${log.length - right}</span><span class="muted">${t('counted until the 2nd ✗')}</span></span>`,
          extra: listTable(misses.map(({ r, i }) => ({ cls: 'is-bad', cells: [i + 1, r.q.label, weekdayName(r.given), r.q.answerText] })), ['#', t('Date'), t('You'), t('Answer')]),
        };
      },
    }, ctx);
  },
};

const division = {
  id: 'exact-division',
  group: 'worldcup',
  name: t('Exact division'),
  tag: t('10d ÷ 5d · Memoriad'),
  tagline: t('10 digits ÷ 5 digits. Always exact.'),
  rules: [['clock', '10:00'], ['check', '+1', 'good'], ['x', '−1', 'bad'], ['divide', t('10d ÷ 5d = 5d')]],
  badge: t('Memoriad event'),
  thumb: paper(miniCol(['4647228075', '÷ 80775'])),
  preview: 'task',
  defaults: { tasks: 20, minutes: 10, layout: 'stack' },
  presets: [
    { name: t('{n} min', { n: 10 }), values: { minutes: 10 } },
    { name: t('{n} min', { n: 5 }), values: { minutes: 5 } },
  ],
  tile: v => ({ big: `${v.minutes}:00`, small: t('10d ÷ 5d') }),
  fields: [tasksF(), minutesF(), layoutF()],
  key: s => `${s.tasks}/${s.minutes}`,
  summary: s => `${tn(s.tasks, 'task')} · ${t('{n} min', { n: s.minutes })}`,
  sample: s => divisionTask(s.layout).html,
  clock: s => [`${s.minutes}:00`, tn(s.tasks, 'task')],
  ...scoreStats,
  best(list, s) { return scoreBest(list, this.key(s)); },
  start(s, ctx) {
    startSheet(this, { total: s.tasks, seconds: s.minutes * 60, key: this.key(s), scoring: 'mcwc', signals: true, make: () => divisionTask(s.layout) }, ctx);
  },
};

/* ---------- interview sprint (the classic two-minute arithmetic drill) ---------- */

const OPS = [['add', '+'], ['sub', '−'], ['mul', '×'], ['div', '÷']];
const opsText = v => OPS.filter(([k]) => v[k]).map(([, c]) => c).join(' ');
/** The problem settings as one string, to tell results at different settings apart. */
const opsKey = s => `${OPS.filter(([k]) => s[k]).map(([k]) => k).join('')}/${s.addLo1}-${s.addHi1}+${s.addLo2}-${s.addHi2}/${s.mulLo1}-${s.mulHi1}x${s.mulLo2}-${s.mulHi2}`;
const rng = (lo, hi) => randInt(Math.min(lo, hi), Math.max(lo, hi));

/** Addition (a + b) from the addition ranges; subtraction is addition in reverse.
 *  Multiplication (a × b) from its ranges; division is multiplication in reverse. */
export function sprintQuestion(s) {
  const ops = OPS.map(([k]) => k).filter(k => s[k]);
  const op = ops.length ? ops[randInt(0, ops.length - 1)] : 'add';
  if (op === 'add' || op === 'sub') {
    const a = rng(s.addLo1, s.addHi1);
    const b = rng(s.addLo2, s.addHi2);
    return op === 'add' ? { a, b, sym: '+', ans: a + b } : { a: a + b, b: a, sym: '−', ans: b };
  }
  const a = rng(s.mulLo1, s.mulHi1);
  const b = rng(s.mulLo2, s.mulHi2);
  return op === 'mul' ? { a, b, sym: '×', ans: a * b } : { a: a * b, b: a, sym: '÷', ans: b };
}

const sprint = {
  id: 'interview-sprint',
  group: 'training',
  name: t('Interview sprint'),
  tag: t('2 min · + − × ÷'),
  tagline: t('Fast mixed sums. No Enter key.'),
  rules: [['clock', '2:00'], ['hash', '+ − × ÷'], ['bolt', t('next appears when right')]],
  thumb: paper('<span class="mini-expr mono">12 × 7</span>'),
  preview: 'sprint',
  defaults: { seconds: '120', add: true, sub: true, mul: true, div: true, addLo1: 2, addHi1: 100, addLo2: 2, addHi2: 100, mulLo1: 2, mulHi1: 12, mulLo2: 2, mulHi2: 100 },
  presets: [
    { name: t('Default'), star: true, values: { seconds: '120', add: true, sub: true, mul: true, div: true, addLo1: 2, addHi1: 100, addLo2: 2, addHi2: 100, mulLo1: 2, mulHi1: 12, mulLo2: 2, mulHi2: 100 } },
    { name: t('Times tables'), values: { add: false, sub: false, mul: true, div: true, mulLo1: 2, mulHi1: 12, mulLo2: 2, mulHi2: 12 } },
    { name: t('Big numbers'), values: { addLo1: 10, addHi1: 999, addLo2: 10, addHi2: 999, mulLo1: 2, mulHi1: 99, mulLo2: 2, mulHi2: 99 } },
  ],
  tile: v => ({ big: mmss(Number(v.seconds)), small: opsText(v) }),
  fields: [
    { type: 'ops', label: t('Problems'), icon: 'hash' },
    { type: 'seg', key: 'seconds', label: t('Duration'), icon: 'clock', options: [['30', '30 s'], ['60', '60 s'], ['120', '120 s'], ['300', '300 s'], ['600', '600 s']].map(([v, l]) => [v, l.replace('s', t('s'))]) },
  ],
  key: s => `${opsKey(s)}/${s.seconds}`,
  summary: s => `${t('{n} s', { n: s.seconds })} · ${opsText(s)}`,
  ...scoreStats,
  entryText: e => t('Score {s} in {time}', { s: e.score, time: mmss(e.seconds) }),
  best(list, s) { return scoreBest(list, this.key(s)); },
  question: s => sprintQuestion(s),
  start(s, ctx) {
    startRapid(this, {
      seconds: Number(s.seconds), input: 'number', layout: 'sprint', feedback: false, key: this.key(s),
      make() {
        const q = sprintQuestion(s);
        return { text: `${q.a} ${q.sym} ${q.b}`, answer: BigInt(q.ans), label: `${q.a} ${q.sym} ${q.b} = ${q.ans}`, answerText: String(q.ans) };
      },
      score(log) {
        const slow = [...log].sort((x, y) => y.ms - x.ms).slice(0, 5);
        const avg = log.length ? log.reduce((a, r) => a + r.ms, 0) / log.length / 1000 : 0;
        return {
          score: log.length,
          line: log.length ? t('Score · {s} per problem', { s: fmtSec(avg) }) : t('Score'),
          extra: slow.length ? `<h3 class="results-title">${t('Slowest')}</h3>${listTable(slow.map(r => ({ cells: [`<span class="mono">${esc(r.q.label)}</span>`, fmtSec(r.ms / 1000)] })), [t('Problem'), t('Time')])}` : '',
        };
      },
    }, ctx);
  },
};

/* ---------- tug of war (v10): two players on one screen, the sprint's problems ---------- */

const PROBLEM_KEYS = ['add', 'sub', 'mul', 'div', 'addLo1', 'addHi1', 'addLo2', 'addHi2', 'mulLo1', 'mulHi1', 'mulLo2', 'mulHi2'];
const problemsOf = v => Object.fromEntries(Object.entries(v).filter(([k]) => PROBLEM_KEYS.includes(k)));
const limitText = sec => (sec === '0' ? '∞' : mmss(Number(sec)));

const tug = {
  id: 'tug-of-war',
  group: 'training',
  name: t('Tug of war'),
  tag: `${t('2 players')} · + − × ÷`,
  tagline: t('One problem, two players. The first right answer pulls the rope.'),
  rules: [['users', t('2 players')], ['bolt', t('first right answer pulls')], ['flag', t('ribbon to your flag wins')]],
  thumb: paper(tugThumbSVG()),
  preview: 'tug',
  // Steps from the centre to a flag and the time limit are practice defaults ('0' = no limit).
  defaults: { p1: '', p2: '', steps: '5', seconds: '120', ...problemsOf(sprint.defaults) },
  presets: sprint.presets.map(p => ({ ...p, values: problemsOf(p.values) })),
  tile: v => ({
    big: opsText(v),
    small: [v.add || v.sub ? `${v.addLo1}–${v.addHi1}` : '', v.mul || v.div ? `${v.mulLo1}–${v.mulHi1} ×` : ''].filter(Boolean).join(' · '),
  }),
  fields: [
    { type: 'players', label: t('Players'), icon: 'users' },
    { type: 'seg', key: 'steps', label: t('Steps to win'), icon: 'flag', options: ['3', '5', '7', '10'].map(v => [v, v]) },
    { type: 'seg', key: 'seconds', label: t('Time'), icon: 'clock', options: ['60', '120', '300', '0'].map(v => [v, limitText(v)]) },
    { type: 'ops', label: t('Problems'), icon: 'hash', advanced: true },
  ],
  key: s => `${s.steps}/${s.seconds}/${opsKey(s)}`,
  summary: s => `${tn(Number(s.steps), 'step')} · ${limitText(s.seconds)} · ${opsText(s)}`,
  metric: e => e.a + e.b,
  metricLabel: t('problems solved'),
  entryText: e => `${e.na} ${e.a} : ${e.b} ${e.nb}`,
  /** Games won by the left and the right player (games stopped early don't count). */
  best(list) {
    const done = list.filter(e => !e.quit);
    if (!done.length) return null;
    return { value: `${done.filter(e => e.win === 0).length} : ${done.filter(e => e.win === 1).length}`, label: t('Games won') };
  },
  question: s => sprintQuestion(s),
  start(s, ctx) { startTug(this, s, ctx); },
};

export const DISCIPLINES = [flash, listening, visual, addition, multiplication, roots, calendar, division, sprint, tug];
export const WORLD_CUP_EVENTS = { calendar, addition, multiplication, roots };
export const byId = id => DISCIPLINES.find(d => d.id === id);
