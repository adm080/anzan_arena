// Every event on the site: its rules text, settings, presets and how a run starts.
// Formats follow the Mental Calculation World Cup 2024 rulebook, the Japan Flash Anzan
// Association's record list, the 2025 All Japan Soroban Championship rules and
// published descriptions of UCMAS and Memoriad.
import { startAnzan, flashPresenter, speechPresenter, unlockSpeech } from './anzan.js';
import { startSheet } from './sheet.js';
import { startRapid, listTable } from './rapid.js';
import {
  makeSequence, randBig, randInt, digitsHTML, fmtBig, parseIntInput, fmtSec, mmss,
  sqrtTask, randomDate, MONTHS, WEEKDAYS, plural, esc,
} from './util.js';

export const GROUPS = [
  { id: 'anzan', title: 'Soroban & anzan', blurb: 'Formats from abacus schools and Japanese soroban contests. You see or hear a run of numbers and give the total.' },
  { id: 'worldcup', title: 'World Cup & Memoriad', blurb: 'The standard events of the Mental Calculation World Cup and Memoriad, with their task sizes, time limits and scoring. Each task is written out; you write only the answer.' },
  { id: 'training', title: 'Interview practice', blurb: 'Not a contest event: a fast drill for the arithmetic tests used in trading-firm hiring.' },
];

const pct = v => `${v}%`;
const digitWord = d => plural(d, 'digit');

/* ---------- shared result text ---------- */

const anzanEntry = e => {
  const setup = `${e.d}d × ${e.n}${e.minus ? ' ±' : ''}`;
  if (e.mode === 'ladder') return `Speed ladder · ${setup} · ${e.fastest ? `best ${fmtSec(e.fastest)}` : 'no correct run'}`;
  const label = e.mode === 'series' ? 'Series' : 'Practice';
  return `${label} · ${setup}${e.iv ? ` at ${fmtSec(e.iv)}` : ''} · ${e.correct}/${e.attempted}`;
};

function anzanBest(list, s, timed) {
  const same = list.filter(e => e.d === s.digits && e.n === s.count && !!e.minus === !!s.minus);
  if (timed) {
    const times = same.map(e => e.fastest).filter(Boolean);
    if (times.length) return `Fastest correct run at ${s.digits}d × ${s.count}: ${fmtSec(Math.min(...times))}`;
  } else if (same.length) {
    const right = same.reduce((a, e) => a + e.correct, 0);
    const tried = same.reduce((a, e) => a + e.attempted, 0);
    return `At ${s.digits}d × ${s.count}: ${right} of ${tried} right so far`;
  }
  return '';
}

const scoreEntry = e => `Score ${e.score} · ${e.correct} right, ${e.wrong} wrong · ${mmss(e.used)}`;
function scoreBest(list, key) {
  const same = list.filter(e => e.key === key);
  return same.length ? `Best at this setup: ${Math.max(...same.map(e => e.score))}` : '';
}

/* ---------- task makers for the written events ---------- */

function columnTask(rows, digits, minus) {
  const { nums, total } = makeSequence({ digits, count: rows, minus });
  return {
    html: `<div class="column mono">${nums.map(n => `<div class="row"><span class="sign">${n < 0n ? '−' : ''}</span><span class="val">${digitsHTML(n)}</span></div>`).join('')}<div class="rule" aria-hidden="true"></div></div>`,
    label: `${rows} × ${digitWord(digits)}`,
    answerText: fmtBig(total),
    check(str) {
      const v = parseIntInput(str);
      return { ok: v !== null && v === total, given: v === null ? str : fmtBig(v) };
    },
  };
}

function productTask(da, db) {
  const a = randBig(da);
  const b = randBig(db);
  const p = a * b;
  return {
    html: `<div class="mult mono"><span class="factor">${digitsHTML(a)}</span><span class="times" aria-label="times">×</span><span class="factor">${digitsHTML(b)}</span></div>`,
    label: `<span class="mono">${fmtBig(a)} × ${fmtBig(b)}</span>`,
    answerText: fmtBig(p),
    check(str) {
      const v = parseIntInput(str);
      return { ok: v !== null && v === p, given: v === null ? str : fmtBig(v) };
    },
  };
}

function divisionTask() {
  let q;
  let d;
  let n;
  do {
    q = randBig(5);
    d = randBig(5);
    n = q * d;
  } while (n.toString().length !== 10);
  return {
    html: `<div class="mult mono"><span class="factor">${digitsHTML(n)}</span><span class="times" aria-label="divided by">÷</span><span class="factor">${digitsHTML(d)}</span></div>`,
    label: `<span class="mono">${fmtBig(n)} ÷ ${fmtBig(d)}</span>`,
    answerText: fmtBig(q),
    check(str) {
      const v = parseIntInput(str);
      return { ok: v !== null && v === q, given: v === null ? str : fmtBig(v) };
    },
  };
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

/* ---------- the events ---------- */

const flash = {
  id: 'flash-anzan',
  group: 'anzan',
  name: 'Flash Anzan',
  native: 'フラッシュ暗算',
  format: '3 digits · 15 numbers · record 1.61 s',
  blurb: 'Numbers flash one at a time in the same spot. Add them as they appear.',
  about: 'Numbers appear one at a time in the same spot and you add them as they come. Flash anzan was created in Japan in 1978 to train abacus users to calculate on an imagined soroban. At the All Japan Soroban Championship the event uses 3-digit numbers, up to 20 per problem.',
  facts: [
    ['Contest format', '3-digit numbers, up to 20 per problem (All Japan Soroban Championship, 2025 rules)'],
    ['World records', '15 three-digit numbers in 1.61 s; 30 in 3.30 s (Guinness, 2024 and 2025)'],
    ['Official records', 'Only set on the Japan Flash Anzan Association’s own software'],
  ],
  defaults: { digits: 2, count: 30, interval: 0.5, show: 80, transition: 'inout', fadeLen: 20, minus: false, sound: 'pick', volume: 70, mode: 'practice', series: 10 },
  presets: [
    { name: 'First steps', values: { digits: 1, count: 5, interval: 1, minus: false } },
    { name: 'Warm-up', values: { digits: 1, count: 10, interval: 0.5, minus: false } },
    { name: 'Two-digit run', values: { digits: 2, count: 30, interval: 0.5, minus: false } },
    { name: 'Plus and minus', values: { digits: 2, count: 10, interval: 0.8, minus: true } },
    { name: 'Three digits, steady', values: { digits: 3, count: 15, interval: 10 / 15, minus: false } },
    { name: 'Three digits, fast', values: { digits: 3, count: 15, interval: 0.2, minus: false } },
    { name: 'Record pace, 15', values: { digits: 3, count: 15, interval: 1.61 / 15, minus: false } },
    { name: 'Record pace, 30', values: { digits: 3, count: 30, interval: 3.3 / 30, minus: false } },
  ],
  fields: [
    { section: 'Numbers', type: 'stepper', key: 'digits', label: 'Digits per number', min: 1, max: 10 },
    { section: 'Numbers', type: 'stepper', key: 'count', label: 'Numbers per problem', min: 2, max: 100 },
    { section: 'Numbers', type: 'toggle', key: 'minus', label: 'Include subtraction', hint: 'Some numbers carry a minus sign, as in UCMAS flash rounds. The running total never drops below zero.' },
    { section: 'Speed', type: 'timing', hint: 'Set either one. Records are quoted as a total, for example 15 numbers in 1.61 s.' },
    { section: 'Display', type: 'seg', key: 'transition', label: 'Transition', options: [['cut', 'Cut'], ['out', 'Fade out'], ['inout', 'Fade in and out']], hint: 'Fading softens each change of number, which many find easier to read. Contest software cuts.' },
    { section: 'Display', type: 'range', key: 'fadeLen', label: 'Fade length', min: 10, max: 50, step: 5, format: v => `${v}% of on-screen time`, disableIf: s => s.transition === 'cut' },
    { section: 'Display', type: 'range', key: 'show', label: 'Number on screen', min: 40, max: 100, step: 5, format: v => `${v}% of each slot`, hint: 'The rest of each slot is blank, so a repeated digit still reads as a new number.' },
    { section: 'Sound', type: 'seg', key: 'sound', label: 'Sound with each number', options: [['pick', 'Pick'], ['wood', 'Wood block'], ['beep', 'Beep'], ['off', 'Off']], sample: true },
    { section: 'Sound', type: 'range', key: 'volume', label: 'Volume', min: 5, max: 100, step: 5, format: pct, disableIf: s => s.sound === 'off' },
    {
      section: 'Mode', type: 'seg', key: 'mode', label: 'Mode', options: [['practice', 'Practice'], ['series', 'Series'], ['ladder', 'Speed ladder']],
      hint: s => ({
        practice: 'Problems keep coming until you quit.',
        series: 'A fixed number of problems at one speed, scored at the end.',
        ladder: 'Each right answer makes the next run 10% faster. One mistake ends it, as in a championship final.',
      })[s.mode],
    },
    { section: 'Mode', type: 'stepper', key: 'series', label: 'Problems in the series', min: 3, max: 50, showIf: s => s.mode === 'series' },
  ],
  summary: s => `${digitWord(s.digits)} · ${s.count} numbers · ${fmtSec(s.interval)} each · ${fmtSec(s.interval * s.count)} in all${s.minus ? ' · plus and minus' : ''}`,
  short: v => `${v.digits}d × ${v.count} · ${fmtSec(v.interval * v.count)}`,
  entryText: anzanEntry,
  bestText: (list, s) => anzanBest(list, s, true),
  start(s, ctx) { startAnzan(this, s, flashPresenter(s), { ...ctx, timed: true }); },
};

const listening = {
  id: 'listening-anzan',
  group: 'anzan',
  name: 'Listening Anzan',
  native: '読上暗算',
  format: 'Read aloud · plus and minus',
  blurb: 'A voice reads the numbers. Keep the running total in your head.',
  about: 'A voice reads numbers aloud, some with “minus” in front, and you keep the running total in your head. Abacus programmes such as UCMAS hold listening rounds, and Japanese soroban exams have a similar event called yomiage anzan. Your browser’s built-in speech voice does the reading, so the voices on offer depend on your device.',
  facts: [
    ['Seen at', 'UCMAS listening rounds, Japanese soroban exams'],
    ['Operations', 'Addition and subtraction'],
  ],
  defaults: { digits: 2, count: 10, minus: true, voice: '', rate: 1.2, gap: 0.3, mode: 'practice', series: 10 },
  presets: [
    { name: 'Beginner', values: { digits: 1, count: 5, minus: false, rate: 1 } },
    { name: 'Club round', values: { digits: 2, count: 10, minus: true, rate: 1.2 } },
    { name: 'Advanced', values: { digits: 3, count: 10, minus: true, rate: 1.5 } },
  ],
  fields: [
    { section: 'Numbers', type: 'stepper', key: 'digits', label: 'Digits per number', min: 1, max: 6 },
    { section: 'Numbers', type: 'stepper', key: 'count', label: 'Numbers per problem', min: 2, max: 50 },
    { section: 'Numbers', type: 'toggle', key: 'minus', label: 'Include subtraction', hint: 'The voice says “minus” before a number to take away. The running total never drops below zero.' },
    { section: 'Voice', type: 'voice' },
    { section: 'Voice', type: 'range', key: 'rate', label: 'Reading speed', min: 0.6, max: 3, step: 0.1, format: v => `${v.toFixed(1)}×` },
    { section: 'Voice', type: 'range', key: 'gap', label: 'Pause between numbers', min: 0, max: 2, step: 0.1, format: v => fmtSec(v) },
    { section: 'Mode', type: 'seg', key: 'mode', label: 'Mode', options: [['practice', 'Practice'], ['series', 'Series']] },
    { section: 'Mode', type: 'stepper', key: 'series', label: 'Problems in the series', min: 3, max: 50, showIf: s => s.mode === 'series' },
  ],
  summary: s => `${digitWord(s.digits)} · ${s.count} numbers · ${s.rate.toFixed(1)}× speed${s.minus ? ' · plus and minus' : ''}`,
  short: v => `${v.digits}d × ${v.count} · ${v.rate.toFixed(1)}×`,
  entryText: anzanEntry,
  bestText: (list, s) => anzanBest(list, s, false),
  prepare: unlockSpeech,
  start(s, ctx) { startAnzan(this, s, speechPresenter(s), { ...ctx, timed: false }); },
};

const visual = {
  id: 'visual-anzan',
  group: 'anzan',
  name: 'Visual Anzan',
  native: '見取暗算',
  format: 'Up to 200 problems · 8 min',
  blurb: 'Columns of numbers with plus and minus signs, solved without writing anything down.',
  about: 'Each problem is a column of numbers, some with a minus sign, solved without writing anything down. In UCMAS visual rounds children get a sheet of up to 200 such problems and 8 minutes. Here the problems come one at a time: type the answer and press Enter for the next.',
  facts: [
    ['Contest format', 'Up to 200 problems in 8 minutes (UCMAS)'],
    ['Scoring', 'Correct answers'],
  ],
  defaults: { rows: 5, digits: 2, minus: true, minutes: 8 },
  presets: [
    { name: 'Beginner', values: { rows: 4, digits: 1, minus: false, minutes: 3 } },
    { name: 'Intermediate', values: { rows: 5, digits: 2, minus: true, minutes: 5 } },
    { name: 'Contest length', values: { rows: 6, digits: 2, minus: true, minutes: 8 } },
    { name: 'Advanced', values: { rows: 8, digits: 3, minus: true, minutes: 8 } },
  ],
  fields: [
    { section: 'Problems', type: 'stepper', key: 'rows', label: 'Numbers per problem', min: 2, max: 20 },
    { section: 'Problems', type: 'stepper', key: 'digits', label: 'Digits per number', min: 1, max: 6 },
    { section: 'Problems', type: 'toggle', key: 'minus', label: 'Include subtraction' },
    { section: 'Time', type: 'stepper', key: 'minutes', label: 'Minutes', min: 1, max: 30 },
  ],
  key: s => `${s.rows}x${s.digits}${s.minus ? '±' : ''}/${s.minutes}`,
  summary: s => `${s.rows} numbers of ${digitWord(s.digits)}${s.minus ? ', plus and minus' : ''} · ${s.minutes} min`,
  short: v => `${v.rows} × ${v.digits}d · ${v.minutes} min`,
  entryText: scoreEntry,
  bestText(list, s) { return scoreBest(list, this.key(s)); },
  start(s, ctx) {
    startSheet(this, {
      total: Infinity, seconds: s.minutes * 60, key: this.key(s), scoring: 'count',
      make: () => columnTask(s.rows, s.digits, s.minus),
    }, ctx);
  },
};

const WC_START = 'Neurons: on the ready, go!';
const WC_SOURCE = 'Mental Calculation World Cup 2024 rules';

const addition = {
  id: 'mcwc-addition',
  group: 'worldcup',
  name: 'Addition',
  format: 'Ten 10-digit numbers · 7 min',
  blurb: 'Add ten 10-digit numbers. Only the final sum is written down.',
  about: 'Each task is a column of ten 10-digit numbers, and only the sum is written down. The World Cup sheet has more tasks than anyone can finish in 7 minutes, and they can be solved in any order. A right answer scores a point and a wrong one takes a point away, so guessing does not pay.',
  facts: [
    ['Time', '7 minutes, with signals at 5 minutes, 1 minute and 10 seconds left'],
    ['Scoring', '+1 per right answer, −1 per wrong one, never below 0'],
    ['Source', WC_SOURCE],
  ],
  defaults: { tasks: 20, rows: 10, digits: 10, minutes: 7 },
  presets: [
    { name: 'World Cup', values: { rows: 10, digits: 10, minutes: 7 } },
    { name: 'Half size', values: { rows: 10, digits: 5, minutes: 7 } },
    { name: 'Starter', values: { rows: 5, digits: 3, minutes: 3 } },
  ],
  fields: [
    { section: 'Tasks', type: 'stepper', key: 'rows', label: 'Numbers per task', min: 2, max: 15 },
    { section: 'Tasks', type: 'stepper', key: 'digits', label: 'Digits per number', min: 1, max: 12 },
    { section: 'Tasks', type: 'stepper', key: 'tasks', label: 'Tasks on the sheet', min: 1, max: 30 },
    { section: 'Time', type: 'stepper', key: 'minutes', label: 'Minutes', min: 1, max: 30 },
  ],
  key: s => `${s.rows}x${s.digits}/${s.tasks}/${s.minutes}`,
  summary: s => `${s.tasks} tasks · ${s.rows} numbers of ${digitWord(s.digits)} · ${s.minutes} min`,
  short: v => `${v.rows} × ${v.digits}d · ${v.minutes} min`,
  entryText: scoreEntry,
  bestText(list, s) { return scoreBest(list, this.key(s)); },
  start(s, ctx) {
    startSheet(this, {
      total: s.tasks, seconds: s.minutes * 60, key: this.key(s), scoring: 'mcwc', signals: true, startText: WC_START,
      make: () => columnTask(s.rows, s.digits, false),
    }, ctx);
  },
};

const multiplication = {
  id: 'mcwc-multiplication',
  group: 'worldcup',
  name: 'Multiplication',
  format: '8 digits × 8 digits · 10 min',
  blurb: 'Multiply two 8-digit numbers and give the full product.',
  about: 'Multiply two 8-digit numbers and write the full product, up to 16 digits. Zeros and ones can appear anywhere except as the first digit. The World Cup allows 10 minutes and scores it like addition: a point for each right answer, a point off for each wrong one.',
  facts: [
    ['Time', '10 minutes'],
    ['Scoring', '+1 per right answer, −1 per wrong one, never below 0'],
    ['Source', WC_SOURCE],
  ],
  defaults: { tasks: 20, a: 8, b: 8, minutes: 10 },
  presets: [
    { name: 'World Cup', values: { a: 8, b: 8, minutes: 10 } },
    { name: 'Four by four', values: { a: 4, b: 4, minutes: 5 } },
    { name: 'Three by two', values: { a: 3, b: 2, minutes: 3 } },
  ],
  fields: [
    { section: 'Tasks', type: 'stepper', key: 'a', label: 'Digits in the first number', min: 1, max: 12 },
    { section: 'Tasks', type: 'stepper', key: 'b', label: 'Digits in the second number', min: 1, max: 12 },
    { section: 'Tasks', type: 'stepper', key: 'tasks', label: 'Tasks on the sheet', min: 1, max: 30 },
    { section: 'Time', type: 'stepper', key: 'minutes', label: 'Minutes', min: 1, max: 30 },
  ],
  key: s => `${s.a}x${s.b}/${s.tasks}/${s.minutes}`,
  summary: s => `${s.tasks} tasks · ${s.a} digits × ${s.b} digits · ${s.minutes} min`,
  short: v => `${v.a}d × ${v.b}d · ${v.minutes} min`,
  entryText: scoreEntry,
  bestText(list, s) { return scoreBest(list, this.key(s)); },
  start(s, ctx) {
    startSheet(this, {
      total: s.tasks, seconds: s.minutes * 60, key: this.key(s), scoring: 'mcwc', signals: true, startText: WC_START,
      make: () => productTask(s.a, s.b),
    }, ctx);
  },
};

const roots = {
  id: 'square-roots',
  group: 'worldcup',
  name: 'Square roots',
  format: '6-digit numbers · 8 significant digits',
  blurb: 'Find the square root of a 6-digit number to 8 significant digits.',
  about: 'Find the square root of a 6-digit number to 8 significant digits. The rulebook’s example is 530179, whose root is 728.13392. An answer counts if it is within 0.000005 of the true root, so the last digit must be rounded: 728.13391 would be marked wrong. Time and scoring are the same as for multiplication.',
  facts: [
    ['Time', '10 minutes'],
    ['Accuracy', 'Within 5 × 10⁻⁶ of the true root'],
    ['Source', WC_SOURCE],
  ],
  defaults: { tasks: 20, rad: 6, sig: 8, minutes: 10 },
  presets: [
    { name: 'World Cup', values: { rad: 6, sig: 8, minutes: 10 } },
    { name: 'Four digits, five places', values: { rad: 4, sig: 5, minutes: 5 } },
    { name: 'Eight digits, ten places', values: { rad: 8, sig: 10, minutes: 10 } },
  ],
  fields: [
    { section: 'Tasks', type: 'stepper', key: 'rad', label: 'Digits under the root', min: 2, max: 12 },
    { section: 'Tasks', type: 'stepper', key: 'sig', label: 'Significant digits in the answer', min: 3, max: 14 },
    { section: 'Tasks', type: 'stepper', key: 'tasks', label: 'Tasks on the sheet', min: 1, max: 30 },
    { section: 'Time', type: 'stepper', key: 'minutes', label: 'Minutes', min: 1, max: 30 },
  ],
  key: s => `${s.rad}/${s.sig}/${s.tasks}/${s.minutes}`,
  summary: s => `${s.tasks} tasks · ${s.rad}-digit numbers · ${s.sig} significant digits · ${s.minutes} min`,
  short: v => `${v.rad}d · ${v.sig} sig. · ${v.minutes} min`,
  entryText: scoreEntry,
  bestText(list, s) { return scoreBest(list, this.key(s)); },
  start(s, ctx) {
    const sig = Math.max(s.sig, Math.ceil(s.rad / 2));
    startSheet(this, {
      total: s.tasks, seconds: s.minutes * 60, key: this.key(s), scoring: 'mcwc', signals: true, startText: WC_START,
      inputMode: 'decimal', placeholder: 'e.g. 728.13392',
      hint: `Give ${sig} significant digits and round the last one. Tasks can be solved in any order.`,
      make: () => rootTask(s.rad, sig),
    }, ctx);
  },
};

const calendar = {
  id: 'calendar-dates',
  group: 'worldcup',
  name: 'Calendar dates',
  format: 'Years 1600–2100 · 1 min',
  blurb: 'Name the weekday of Gregorian dates, as many as you can in a minute.',
  about: 'Give the weekday of dates from 1600 to 2100 in the Gregorian calendar. The World Cup sheet writes dates day first, as 08-12-1721 for 8 December 1721, and answers may be numbers from 1 (Monday) to 7 (Sunday). Problems count in order, and the score is the number of right answers before your second mistake.',
  facts: [
    ['Time', '1 minute'],
    ['Scoring', 'Right answers before the second mistake'],
    ['Source', WC_SOURCE],
  ],
  defaults: { from: 1600, to: 2100, seconds: '60', dateFormat: 'numeric', feedback: true },
  presets: [
    { name: 'World Cup', values: { from: 1600, to: 2100, seconds: '60' } },
    { name: 'This century', values: { from: 2000, to: 2099, seconds: '60' } },
    { name: 'Five-minute run', values: { from: 1600, to: 2100, seconds: '300' } },
  ],
  fields: [
    { section: 'Dates', type: 'stepper', key: 'from', label: 'From year', min: 1583, max: 9999 },
    { section: 'Dates', type: 'stepper', key: 'to', label: 'To year', min: 1583, max: 9999 },
    { section: 'Dates', type: 'seg', key: 'dateFormat', label: 'Date format', options: [['numeric', '08-12-1721'], ['words', '8 December 1721']] },
    { section: 'Time', type: 'seg', key: 'seconds', label: 'Round length', options: [['60', '1 min'], ['120', '2 min'], ['300', '5 min']] },
    { section: 'Time', type: 'toggle', key: 'feedback', label: 'Show right and wrong after each date', hint: 'Off is closer to the contest, where you only learn your score at the end.' },
  ],
  key: s => `${Math.min(s.from, s.to)}-${Math.max(s.from, s.to)}/${s.seconds}`,
  summary: s => `Years ${Math.min(s.from, s.to)}–${Math.max(s.from, s.to)} · ${mmss(Number(s.seconds))} round`,
  short: v => `${v.from}–${v.to} · ${mmss(Number(v.seconds))}`,
  entryText: e => `Score ${e.score} · ${e.correct} right, ${e.wrong} wrong`,
  bestText(list, s) { return scoreBest(list, this.key(s)); },
  start(s, ctx) {
    const y0 = Math.min(s.from, s.to);
    const y1 = Math.max(s.from, s.to);
    startRapid(this, {
      seconds: Number(s.seconds), input: 'weekday', feedback: s.feedback, key: this.key(s), startText: WC_START,
      make() {
        const d = randomDate(y0, y1);
        const text = s.dateFormat === 'numeric'
          ? `${String(d.d).padStart(2, '0')}-${String(d.m + 1).padStart(2, '0')}-${d.y}`
          : `${d.d} ${MONTHS[d.m]} ${d.y}`;
        return { html: `<p class="date mono">${text}</p>`, answer: d.wd, label: `${d.d} ${MONTHS[d.m]} ${d.y}`, answerText: WEEKDAYS[d.wd] };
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
          line: `World Cup score: right answers before your second mistake. In all, ${right} right and ${log.length - right} wrong.`,
          extra: listTable(misses.map(({ r, i }) => ({
            cls: 'is-bad',
            cells: [i + 1, r.q.label, WEEKDAYS[r.given], r.q.answerText],
          })), ['#', 'Date', 'Your answer', 'Correct answer']),
        };
      },
    }, ctx);
  },
};

const division = {
  id: 'exact-division',
  group: 'worldcup',
  name: 'Exact division',
  format: '10 digits ÷ 5 digits',
  blurb: 'Divide a 10-digit number by a 5-digit number. It always comes out exact.',
  about: 'Divide a 10-digit number by a 5-digit number. Every task divides exactly and the answer has 5 digits. Memoriad lists this among its calculation events alongside the four World Cup ones. Its time limit is not in the sources used here, so the default below is a practice setting, scored like the World Cup events.',
  facts: [
    ['Task', '10-digit number ÷ 5-digit number = 5-digit answer'],
    ['Seen at', 'Memoriad'],
  ],
  defaults: { tasks: 20, minutes: 10 },
  presets: [
    { name: 'Ten minutes', values: { minutes: 10 } },
    { name: 'Five minutes', values: { minutes: 5 } },
  ],
  fields: [
    { section: 'Tasks', type: 'stepper', key: 'tasks', label: 'Tasks on the sheet', min: 1, max: 30 },
    { section: 'Time', type: 'stepper', key: 'minutes', label: 'Minutes', min: 1, max: 30 },
  ],
  key: s => `${s.tasks}/${s.minutes}`,
  summary: s => `${s.tasks} tasks · ${s.minutes} min`,
  short: v => `${v.minutes} min`,
  entryText: scoreEntry,
  bestText(list, s) { return scoreBest(list, this.key(s)); },
  start(s, ctx) {
    startSheet(this, {
      total: s.tasks, seconds: s.minutes * 60, key: this.key(s), scoring: 'mcwc', signals: true,
      make: divisionTask,
    }, ctx);
  },
};

const sprint = {
  id: 'interview-sprint',
  group: 'training',
  name: 'Interview sprint',
  format: '2 min · + − × ÷',
  blurb: 'Rapid mixed arithmetic. Each answer counts the moment you type it.',
  about: 'Trading firms often screen candidates with a timed arithmetic test, and the usual practice is a two-minute round of mixed problems. Addition uses numbers from 2 to 100 and multiplication uses 2–12 times 2–100; subtraction and division are the same problems run backwards. There is no Enter key: the next problem appears the moment your answer is right.',
  facts: [
    ['Round', 'Mixed + − × ÷ against the clock'],
    ['Scoring', 'Problems solved'],
  ],
  defaults: { seconds: '120', add: true, sub: true, mul: true, div: true },
  presets: [
    { name: 'Two minutes, all four', values: { seconds: '120', add: true, sub: true, mul: true, div: true } },
    { name: 'Times and divide', values: { seconds: '120', add: false, sub: false, mul: true, div: true } },
    { name: 'Eight minutes', values: { seconds: '480', add: true, sub: true, mul: true, div: true } },
  ],
  fields: [
    { section: 'Problems', type: 'checks', label: 'Operations', options: [['add', 'Add +'], ['sub', 'Subtract −'], ['mul', 'Multiply ×'], ['div', 'Divide ÷']] },
    { section: 'Time', type: 'seg', key: 'seconds', label: 'Round length', options: [['60', '1 min'], ['120', '2 min'], ['300', '5 min'], ['480', '8 min']] },
  ],
  key: s => `${['add', 'sub', 'mul', 'div'].filter(k => s[k]).join('')}/${s.seconds}`,
  summary: s => `${mmss(Number(s.seconds))} · ${[['add', '+'], ['sub', '−'], ['mul', '×'], ['div', '÷']].filter(([k]) => s[k]).map(([, c]) => c).join(' ')}`,
  short: v => `${mmss(Number(v.seconds))} · ${[['add', '+'], ['sub', '−'], ['mul', '×'], ['div', '÷']].filter(([k]) => v[k]).map(([, c]) => c).join(' ')}`,
  entryText: e => `Score ${e.score} in ${mmss(e.seconds)}`,
  bestText(list, s) { return scoreBest(list, this.key(s)); },
  start(s, ctx) {
    const ops = ['add', 'sub', 'mul', 'div'].filter(k => s[k]);
    if (!ops.length) ops.push('add');
    startRapid(this, {
      seconds: Number(s.seconds), input: 'number', feedback: false, key: this.key(s),
      make() {
        const op = ops[randInt(0, ops.length - 1)];
        let a; let b; let sym; let ans;
        if (op === 'add' || op === 'sub') {
          const x = randInt(2, 100);
          const y = randInt(2, 100);
          [a, b, sym, ans] = op === 'add' ? [x, y, '+', x + y] : [x + y, x, '−', y];
        } else {
          const x = randInt(2, 12);
          const y = randInt(2, 100);
          [a, b, sym, ans] = op === 'mul' ? [x, y, '×', x * y] : [x * y, x, '÷', y];
        }
        return { html: `<p class="expr mono">${a} ${sym} ${b}</p>`, answer: BigInt(ans), label: `${a} ${sym} ${b} = ${ans}`, answerText: String(ans) };
      },
      score(log) {
        const slow = [...log].sort((x, y) => y.ms - x.ms).slice(0, 5);
        const avg = log.length ? log.reduce((t, r) => t + r.ms, 0) / log.length / 1000 : 0;
        return {
          score: log.length,
          line: log.length ? `Problems solved. Average ${fmtSec(avg)} per problem.` : 'Problems solved.',
          extra: slow.length ? `<h3 class="results-title">Slowest problems</h3>${listTable(slow.map(r => ({ cells: [`<span class="mono">${esc(r.q.label)}</span>`, fmtSec(r.ms / 1000)] })), ['Problem', 'Time'])}` : '',
        };
      },
    }, ctx);
  },
};

export const DISCIPLINES = [flash, listening, visual, addition, multiplication, roots, calendar, division, sprint];
export const byId = id => DISCIPLINES.find(d => d.id === id);
