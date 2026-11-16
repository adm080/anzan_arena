// World Cup mode: the four standard events of the Mental Calculation World Cup in the
// rulebook's order, scored the official way: each event gives 100 × your score ÷ the
// winner's score. The "winner" here is the 2024 gold medallist, so 400 is the maximum.
import { WORLD_CUP_EVENTS as EVENTS } from './disciplines.js';
import { openStage } from './stage.js';
import { addSession } from './storage.js';
import { icon } from './icons.js';
import { mmss } from './util.js';
import { burst } from './fx.js';
import * as audio from './audio.js';
import { t } from './i18n.js';

/** Top three scores per event at the Mental Calculation World Cup 2024 (gold, silver, bronze). */
export const PODIUM_2024 = {
  calendar: [100, 62, 61],
  addition: [29, 22, 20],
  multiplication: [25, 17, 17],
  roots: [82, 61, 26],
};

/** Rulebook order and times (minutes). "short" keeps the calendar minute and shortens the rest. */
export const ROUNDS = [
  { key: 'calendar', name: t('Calendar'), icon: 'calendar', full: 1, short: 1, settings: m => ({ from: 1600, to: 2100, seconds: String(m * 60), dateFormat: 'numeric', feedback: false }) },
  { key: 'addition', name: t('Addition'), icon: 'plus', full: 7, short: 2, settings: m => ({ tasks: 40, rows: 10, digits: 10, minutes: m }) },
  { key: 'multiplication', name: t('Multiplication'), icon: 'x', full: 10, short: 3, settings: m => ({ tasks: 35, a: 8, b: 8, minutes: m }) },
  { key: 'roots', name: t('Square roots'), icon: 'root', full: 10, short: 3, settings: m => ({ tasks: 100, rad: 6, sig: 8, minutes: m }) },
];

const minutesOf = (r, length) => (length === 'short' ? r.short : r.full);
const totalMinutes = length => ROUNDS.reduce((t, r) => t + minutesOf(r, length), 0);
/** Medal scores scaled to the round length, so a shorter round is compared fairly. */
const podium = (r, length) => PODIUM_2024[r.key].map(x => (x * minutesOf(r, length)) / r.full);
const fmtPts = p => p.toFixed(2);
const fmtRef = x => (Number.isInteger(x) ? String(x) : x.toFixed(1));

/** The four stations as a track. `now` highlights one; `scores` marks finished rounds. */
export function stationsHTML({ now = -1, scores = [], length = 'full', gold = false } = {}) {
  return `<ol class="wc-stations">${ROUNDS.map((r, i) => {
    const done = i < scores.length;
    const cls = done ? 'is-done' : i === now ? 'is-now' : '';
    const sub = done ? `<span class="mono wc-sub">${scores[i]}</span>` : `<span class="mono wc-sub">${mmss(minutesOf(r, length) * 60)}</span>`;
    return `<li class="${cls}"><span class="wc-dot">${done ? icon('check') : icon(r.icon)}</span><b>${r.name}</b>${sub}${gold ? `<span class="wc-gold mono">${icon('trophy')}${fmtRef(podium(r, length)[0])}</span>` : ''}</li>`;
  }).join('')}</ol>`;
}

const lengthName = l => (l === 'full' ? t('official') : t('short'));

export const worldCup = {
  id: 'world-cup',
  group: 'worldcup',
  name: t('World Cup mode'),
  tag: t('4 events · one score'),
  tagline: t('Four events in a row. One combined score.'),
  rules: [['trophy', t('4 events')], ['check', t('100 pts per event'), 'good'], ['star', t('vs 2024 medallists')]],
  badge: t('World Cup rules'),
  preview: 'worldcup',
  defaults: { length: 'full' },
  presets: [],
  fields: [
    { type: 'seg', key: 'length', label: t('Length'), icon: 'clock', options: [['full', t('Official · {n} min', { n: totalMinutes('full') })], ['short', t('Short · {n} min', { n: totalMinutes('short') })]] },
  ],
  summary: s => `${t('{n} min', { n: totalMinutes(s.length) })} · ${t('max 400 points')}`,
  entryText: e => `${fmtPts(e.score)} ${t('points')} · ${lengthName(e.length)}`,
  metric: e => Math.round(e.score),
  metricLabel: t('points'),
  metricMax: 400,
  best(list, s) {
    const same = list.filter(e => e.length === s.length);
    return same.length ? { value: fmtPts(Math.max(...same.map(e => e.score))), label: t('Best combined score · {l}', { l: lengthName(s.length) }) } : null;
  },
  start(s, ctx) { startWorldCup(this, s, ctx); },
};

function startWorldCup(def, s, ctx) {
  const scores = [];

  function between(i) {
    const r = ROUNDS[i];
    const stage = openStage({ dark: false, title: def.name, onQuit: () => { stage.close(); ctx.onExit(); } });
    stage.setStatus(t('Round {i} of {n}', { i: i + 1, n: ROUNDS.length }));
    stage.body.innerHTML = `
      <div class="wc-between">
        ${stationsHTML({ now: i, scores, length: s.length })}
        <div class="wc-next">
          <p class="wc-round">${t('Round {i} of {n}', { i: i + 1, n: ROUNDS.length })}</p>
          <h2 class="wc-title">${icon(r.icon)}<span>${r.name}</span></h2>
          <ul class="rules">
            <li>${icon('clock')}<span class="mono">${mmss(minutesOf(r, s.length) * 60)}</span></li>
            <li>${icon('trophy')}<span class="mono">${t('gold 2024: {n}', { n: fmtRef(podium(r, s.length)[0]) })}</span></li>
          </ul>
          <button type="button" class="btn btn-accent btn-big" id="wc-go">${icon('play')}<span>${t('Start round {i}', { i: i + 1 })}</span></button>
        </div>
      </div>`;
    const go = stage.body.querySelector('#wc-go');
    go.addEventListener('click', () => { stage.close(); play(i); });
    go.focus();
  }

  function play(i) {
    const r = ROUNDS[i];
    const last = i === ROUNDS.length - 1;
    EVENTS[r.key].start(r.settings(minutesOf(r, s.length)), {
      onExit: ctx.onExit,
      chain: {
        nextLabel: last ? t('See final score') : t('Next: {name}', { name: ROUNDS[i + 1].name }),
        onNext: res => {
          scores.push(res.score);
          if (last) final();
          else between(i + 1);
        },
      },
    });
  }

  function final() {
    const parts = ROUNDS.map((r, i) => {
      const pod = podium(r, s.length);
      const score = scores[i];
      const points = Math.min(100, Math.round((10000 * score) / pod[0]) / 100);
      const place = score >= pod[0] ? 1 : score >= pod[1] ? 2 : score >= pod[2] ? 3 : 0;
      return { r, score, points, pod, place };
    });
    const total = Math.round(parts.reduce((t, p) => t + p.points, 0) * 100) / 100;
    addSession(def.id, { t: Date.now(), score: total, length: s.length, parts: scores.slice() });

    const stage = openStage({ dark: false, title: def.name, onQuit: () => { stage.close(); ctx.onExit(); } });
    stage.setStatus(t('Final score'));
    stage.body.innerHTML = `
      <div class="wc-final">
        <div class="score-head">
          <p class="summary-big mono">${fmtPts(total)}</p>
          <p class="summary-line">${t('points of 400')}${s.length === 'short' ? ` · ${t('medal scores scaled to the short times')}` : ''}</p>
        </div>
        <div class="wc-rows">${parts.map(rowHTML).join('')}</div>
        <p class="wc-legend"><span><i class="m1"></i>${t('gold')}</span><span><i class="m2"></i>${t('silver')}</span><span><i class="m3"></i>${t('bronze')}</span><span>${t('World Cup 2024')}</span></p>
        <div class="verdict-actions">
          <button type="button" class="btn btn-ghost" data-act="back">${t('Back')}</button>
          <button type="button" class="btn btn-accent" data-act="again">${icon('play')}<span>${t('Play again')}</span></button>
        </div>
      </div>`;
    stage.body.querySelector('[data-act="back"]').addEventListener('click', () => { stage.close(); ctx.onExit(); });
    stage.body.querySelector('[data-act="again"]').addEventListener('click', () => { stage.close(); startWorldCup(def, s, ctx); });
    const medals = [...stage.body.querySelectorAll('.wc-medal')];
    medals.forEach((m, i) => setTimeout(() => burst(m, { count: 14, spread: 46 }), 300 + i * 250));
    if (medals.length) audio.play('streak', { volume: 0.4 });
    stage.body.querySelector('[data-act="again"]').focus();
  }

  between(0);
}

function rowHTML(p) {
  const top = Math.max(p.pod[0], p.score) * 1.06 || 1;
  const pos = x => `${((100 * x) / top).toFixed(1)}%`;
  const medal = p.place ? `<span class="wc-medal m${p.place}">${['', t('1st'), t('2nd'), t('3rd')][p.place]}</span>` : '';
  return `
    <div class="wc-row">
      <div class="wc-row-head">
        <span class="wc-row-name">${icon(p.r.icon)}<b>${p.r.name}</b></span>
        ${medal}
        <span class="wc-pts mono">${fmtPts(p.points)}<small> ${t('pts')}</small></span>
      </div>
      <div class="wc-bar" role="img" aria-label="${p.r.name}: ${t('your score {n}', { n: p.score })}; ${t('gold')} ${fmtRef(p.pod[0])}, ${t('silver')} ${fmtRef(p.pod[1])}, ${t('bronze')} ${fmtRef(p.pod[2])}">
        <span class="wc-fill" style="width:${pos(p.score)}"></span>
        <span class="wc-tick m3" style="left:${pos(p.pod[2])}"></span>
        <span class="wc-tick m2" style="left:${pos(p.pod[1])}"></span>
        <span class="wc-tick m1" style="left:${pos(p.pod[0])}"></span>
        <span class="wc-you mono" style="left:${Math.min(96, Math.max(4, (100 * p.score) / top)).toFixed(1)}%">${p.score}</span>
      </div>
    </div>`;
}
