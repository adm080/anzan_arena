// App shell (v2, visual): home, event pages with live previews, picture-based controls, results chart.
import { GROUPS, DISCIPLINES, byId, SAMPLE } from './disciplines.js';
import * as store from './storage.js';
import * as audio from './audio.js';
import { flashPresenter, speechPresenter, speechVoices, hasSpeech, sayText, unlockSpeech, FLASH_COLORS, FLASH_FONTS, FLASH_SIZES, applyScheme } from './anzan.js';
import { worldCup, stationsHTML, ROUNDS } from './worldcup.js';
import { clamp, esc, when, fmtSec, fmtBig, makeSequence, randomDate } from './util.js';
import { icon } from './icons.js';
import { flame, burst, roll, replay } from './fx.js';

const SITE = 'Anzan Arena';
const app = document.getElementById('app');
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
let cleanupView = null;

const html = str => {
  const t = document.createElement('template');
  t.innerHTML = str.trim();
  return t.content.firstElementChild;
};
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const isPlaying = () => document.documentElement.classList.contains('is-playing');

/* ---------- sound switch in the top bar ---------- */

const soundBtn = document.getElementById('sound-toggle');
function syncSound() {
  const on = !audio.isMuted();
  soundBtn.setAttribute('aria-pressed', String(on));
  soundBtn.setAttribute('aria-label', on ? 'Sound on' : 'Sound off');
  soundBtn.innerHTML = icon(on ? 'sound' : 'soundOff');
}
audio.setMuted(store.getPref('muted', false));
syncSound();
soundBtn.addEventListener('click', () => {
  audio.setMuted(!audio.isMuted());
  store.setPref('muted', audio.isMuted());
  if (!audio.isMuted()) { audio.unlock(); audio.play('pick', { volume: 0.6 }); }
  syncSound();
});

/* ---------- day streak ---------- */

const dayEl = document.getElementById('day-streak');
function syncDayStreak() {
  const { count, best } = store.dayStreak();
  dayEl.classList.toggle('is-cold', count === 0);
  dayEl.querySelector('.day-num').textContent = count;
  dayEl.title = `${count} day${count === 1 ? '' : 's'} in a row · best ${best}`;
  dayEl.querySelector('.sr-only').textContent = `${count}-day streak`;
}
dayEl.querySelector('.day-flame').innerHTML = flame();
syncDayStreak();

window.addEventListener('anzan:day-streak', e => {
  const { from, to } = e.detail;
  dayEl.classList.remove('is-cold');
  roll(dayEl.querySelector('.day-num'), from, to);
  replay(dayEl, 'is-up');
  burst(dayEl.querySelector('.day-flame'), { count: 12, spread: 34 });
  dayEl.title = `${to} day${to === 1 ? '' : 's'} in a row`;
  dayEl.querySelector('.sr-only').textContent = `${to}-day streak`;
  const pop = html(`<div class="day-pop" role="status"><span class="flame-wrap">${flame()}</span><span><b class="mono">${to}</b> ${to === 1 ? 'day streak started' : 'days in a row'}</span></div>`);
  document.body.append(pop);
  burst(pop.querySelector('.flame-wrap'), { count: 16, spread: 60 });
  audio.play('streak', { volume: 0.4 });
  setTimeout(() => pop.classList.add('is-out'), 2600);
  setTimeout(() => pop.remove(), 3100);
});

/* ---------- routing ---------- */

function route() {
  cleanupView?.();
  cleanupView = null;
  const id = location.hash.slice(1);
  const d = id === worldCup.id ? worldCup : byId(id);
  if (d) renderEvent(d);
  else renderHome();
  document.title = d ? `${d.name} · ${SITE}` : SITE;
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);

/* ---------- home ---------- */

function renderHome() {
  app.innerHTML = `
    <section class="hero wrap">
      <div class="hero-copy">
        <h1>Mental arithmetic, contest style</h1>
        <ul class="hero-tags">
          <li>${icon('bolt')} Flash anzan</li>
          <li>${icon('trophy')} World Cup events</li>
          <li>${icon('stopwatch')} Interview drills</li>
        </ul>
        <a class="btn btn-accent btn-big" href="#flash-anzan">${icon('play')} Start flash anzan</a>
      </div>
      <div class="hero-stage" aria-hidden="true">
        <div class="hero-screen"><span class="hero-num mono" id="demo-num">47</span><span class="pick-pulse" id="demo-pulse"></span></div>
        <div class="dots hero-dots" id="demo-dots">${'<i></i>'.repeat(30)}</div>
      </div>
    </section>
    ${GROUPS.map(groupHTML).join('')}
    <footer class="foot wrap"><p>Formats from the official rules of the Mental Calculation World Cup, the Japan Flash Anzan Association, UCMAS and Memoriad. Practice only: results are not official records.</p></footer>`;
  cleanupView = startDemo();
}

function groupHTML(g) {
  const list = DISCIPLINES.filter(d => d.group === g.id);
  return `
    <section class="group group-${g.id}" aria-labelledby="g-${g.id}">
      <div class="wrap">
        <h2 id="g-${g.id}">${icon(g.icon)}<span>${g.title}</span>${g.badge ? `<span class="badge">${g.badge}</span>` : ''}</h2>
        ${g.id === 'worldcup' ? wcBannerHTML() : ''}
        <div class="cards cards-${list.length}">${list.map(cardHTML).join('')}</div>
      </div>
    </section>`;
}

function wcBannerHTML() {
  const s = store.loadSettings(worldCup.id, worldCup.defaults);
  const b = worldCup.best(store.sessions(worldCup.id), s);
  return `
    <a class="wc-banner" href="#${worldCup.id}">
      <span class="wc-banner-text">
        <span class="wc-banner-icon">${icon('trophy')}</span>
        <span class="wc-banner-name">${worldCup.name}</span>
        <span class="wc-banner-tag">${worldCup.tagline}</span>
        ${b ? `<span class="th-best is-inline">${icon('star')}${esc(b.value)} pts</span>` : ''}
      </span>
      ${stationsHTML({ gold: true })}
    </a>`;
}

function cardHTML(d) {
  const s = store.loadSettings(d.id, d.defaults);
  const b = d.best(store.sessions(d.id), s);
  return `
    <a class="card" href="#${d.id}">
      <span class="thumb">${d.thumb}${b ? `<span class="th-best">${icon('star')}${esc(b.value)}</span>` : ''}</span>
      <span class="card-text"><span class="card-name">${d.name}</span><span class="card-tag mono">${d.tag}</span>${d.rules ? `<span class="card-chips">${d.rules.map(([ic, t]) => `<span>${icon(ic)}${t}</span>`).join('')}</span>` : ''}</span>
    </a>`;
}

/** Hero screen: numbers fade in and out, a dot lights per number, a ring pulses for the pick sound. */
function startDemo() {
  const num = document.getElementById('demo-num');
  const pulse = document.getElementById('demo-pulse');
  const dots = [...document.querySelectorAll('#demo-dots i')];
  dots[0]?.classList.add('on');
  if (REDUCE) return null;
  let k = 1;
  let swap = 0;
  const iv = setInterval(() => {
    num.classList.add('is-out');
    swap = setTimeout(() => {
      if (k >= dots.length) { k = 0; dots.forEach(x => x.classList.remove('on')); }
      let n;
      do { n = 10 + Math.floor(Math.random() * 90); } while (String(n) === num.textContent);
      num.textContent = n;
      dots[k++].classList.add('on');
      num.classList.remove('is-out');
      pulse.classList.remove('go');
      void pulse.offsetWidth;
      pulse.classList.add('go');
    }, 160);
  }, 800);
  return () => { clearInterval(iv); clearTimeout(swap); };
}

/* ---------- event page ---------- */

function chipsHTML(d) {
  if (d.steps) {
    return `<ol class="steps">${d.steps.map(([ic, t]) => `<li>${icon(ic)}<span>${t}</span></li>`).join('')}</ol>`;
  }
  return `<ul class="rules">${d.rules.map(([ic, t, tone]) => `<li class="${tone ? `is-${tone}` : ''}">${icon(ic)}<span class="mono">${t}</span></li>`).join('')}</ul>`;
}

function levelHTML(d, s, p, i) {
  const t = d.tile({ ...s, ...p.values });
  return `<button type="button" class="level${p.star ? ' is-star' : ''}" data-i="${i}" aria-pressed="false">
      <span class="level-name">${p.star ? icon('star') : ''}${p.name}</span>
      <span class="level-big mono">${t.big}</span>
      <span class="level-meta mono">${t.small}</span>
    </button>`;
}

function renderEvent(d) {
  const s = store.loadSettings(d.id, d.defaults);
  app.innerHTML = `
    <div class="ev wrap">
      <a class="back" href="#">${icon('back')}<span>All events</span></a>
      <div class="ev-top">
        <div class="pv" id="pv"></div>
        <div class="ev-info">
          ${d.badge ? `<p class="badge">${icon('trophy')}${d.badge}</p>` : ''}
          <h1>${d.name}${d.native ? ` <span class="native" lang="ja">${d.native}</span>` : ''}</h1>
          <p class="tagline">${d.tagline}</p>
          ${chipsHTML(d)}
          <div class="levels levels-${d.levels.length}" id="levels" role="group" aria-label="Level">${d.levels.map((p, i) => levelHTML(d, s, p, i)).join('')}</div>
          <div class="launch">
            <p class="summary mono" id="summary"></p>
            <button class="btn btn-accent btn-big" type="button" id="start">${icon('play')}<span>Start</span></button>
          </div>
        </div>
      </div>
      ${d.fields.length ? `<details class="customize" id="customize"${store.getPref('customize', false) ? ' open' : ''}>
        <summary>${icon('sliders')}<span>Customize</span></summary>
        <form class="ctl-form" id="settings" novalidate></form>
      </details>` : ''}
      <section class="stats" id="stats" aria-labelledby="stats-title"></section>
    </div>`;

  const form = app.querySelector('#settings');
  const levels = app.querySelector('#levels');
  const summaryEl = app.querySelector('#summary');
  const statsEl = app.querySelector('#stats');
  const preview = mountPreview(d, s, app.querySelector('#pv'));

  const refresh = () => {
    store.saveSettings(d.id, s);
    summaryEl.textContent = d.summary(s);
    levels.querySelectorAll('.level').forEach(b => {
      const p = d.levels[Number(b.dataset.i)];
      b.setAttribute('aria-pressed', String(Object.entries(p.values).every(([k, v]) => s[k] === v)));
    });
    form?.querySelectorAll('.ctl').forEach(c => {
      c.hidden = c._field.showIf ? !c._field.showIf(s) : false;
      c._sync?.();
    });
    preview.update();
    renderStats(d, s, statsEl);
  };

  levels.addEventListener('click', e => {
    const b = e.target.closest('.level');
    if (!b) return;
    Object.assign(s, d.levels[Number(b.dataset.i)].values);
    refresh();
  });
  app.querySelector('#customize')?.addEventListener('toggle', e => store.setPref('customize', e.target.open));
  if (form) buildControls(form, d, s, refresh);
  refresh();

  const launch = () => {
    if (isPlaying()) return;
    audio.unlock();
    d.prepare?.();
    preview.pause();
    d.start(s, { onExit: () => { renderStats(d, s, statsEl); preview.resume(); } });
  };
  app.querySelector('#start').addEventListener('click', launch);
  form?.addEventListener('submit', e => { e.preventDefault(); launch(); });
  const onKey = e => {
    if (e.key !== 'Enter' || isPlaying() || e.defaultPrevented) return;
    if (e.target.closest?.('button, a, select, textarea, input, summary')) return;
    e.preventDefault();
    launch();
  };
  document.addEventListener('keydown', onKey);
  cleanupView = () => { document.removeEventListener('keydown', onKey); preview.destroy(); };
}

/* ---------- live previews ---------- */

function mountPreview(d, s, el) {
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  const clearTimers = () => { timers.forEach(clearTimeout); timers.clear(); };
  let alive = true;
  let paused = false;
  let halt = () => {};
  let start = () => {};
  let deb = 0;
  const api = {
    update() { clearTimeout(deb); deb = setTimeout(() => { if (alive && !paused) { halt(); start(); } }, 160); },
    pause() { paused = true; halt(); },
    resume() { paused = false; halt(); start(); },
    destroy() { alive = false; clearTimeout(deb); halt(); },
  };

  const strip = (a, b) => `<div class="pv-strip">${a}<span class="pv-time mono" id="pv-time">${b || ''}</span></div>`;
  const clockStrip = () => strip(`<span class="pv-clock mono">${icon('clock')}<span id="pv-c1"></span></span>`, '');
  const setClock = () => {
    const [a, b] = d.clock ? d.clock(s) : [d.summary(s), ''];
    el.querySelector('#pv-c1').textContent = a;
    el.querySelector('#pv-time').textContent = b;
  };

  if (d.preview === 'flash') {
    el.innerHTML = `
      <div class="pv-screen" id="pv-screen">
        <div class="flash-num" aria-hidden="true"></div>
        <button type="button" class="pv-sound" id="pv-sound" aria-pressed="false" aria-label="Sound in preview">${icon('soundOff')}</button>
      </div>
      ${strip('<div class="dots" id="pv-dots"></div>')}`;
    const screen = el.querySelector('#pv-screen');
    const dotsEl = el.querySelector('#pv-dots');
    const num = screen.querySelector('.flash-num');
    const soundToggle = el.querySelector('#pv-sound');
    let sound = false;
    let stopFlash = null;
    const drawStrip = () => {
      dotsEl.innerHTML = '<i></i>'.repeat(s.count);
      el.querySelector('#pv-time').textContent = `${fmtSec(s.interval)} each`;
    };
    start = () => {
      drawStrip();
      applyScheme(screen, s);
      const seq = makeSequence({ digits: s.digits, count: s.count, minus: s.minus });
      if (REDUCE) {
        num.innerHTML = fmtBig(seq.nums[0]);
        num.style.opacity = '1';
        num.style.fontFamily = (FLASH_FONTS[s.font] || FLASH_FONTS.mono).css;
        num.style.fontSize = `min(${(150 / Math.max(s.digits, 2.2)).toFixed(1)}cqw, 52cqh)`;
        return;
      }
      const dots = dotsEl.children;
      stopFlash = flashPresenter({ ...s, sound: sound ? s.sound : 'off' }, { fit: 'container', onIndex: i => dots[i]?.classList.add('on') })(
        screen, seq.nums, s.interval, () => { stopFlash = null; if (alive && !paused) later(start, 900); });
    };
    halt = () => { stopFlash?.(); stopFlash = null; clearTimers(); };
    soundToggle.addEventListener('click', () => {
      audio.unlock();
      sound = !sound;
      soundToggle.setAttribute('aria-pressed', String(sound));
      soundToggle.innerHTML = icon(sound ? 'sound' : 'soundOff');
      halt();
      start();
    });
    screen.addEventListener('click', e => { if (REDUCE && !e.target.closest('button')) { halt(); stopFlash = flashPresenter(s, { fit: 'container' })(screen, makeSequence(s).nums, s.interval, () => {}); } });
  }

  if (d.preview === 'listen') {
    el.innerHTML = `
      <div class="pv-screen pv-listen" id="pv-screen">
        <div class="wave" aria-hidden="true">${'<i></i>'.repeat(9)}</div>
        <div class="listen-dots" hidden></div>
        <p class="pv-answer mono" id="pv-answer" hidden></p>
        <button type="button" class="btn btn-accent pv-play" id="pv-play">${icon('play')}<span>Hear a sample</span></button>
      </div>
      ${strip('<div class="dots" id="pv-dots"></div>')}`;
    const screen = el.querySelector('#pv-screen');
    const ans = el.querySelector('#pv-answer');
    let stop = null;
    start = () => {
      el.querySelector('#pv-dots').innerHTML = '<i></i>'.repeat(s.count);
      el.querySelector('#pv-time').textContent = `${s.rate.toFixed(1)}×`;
    };
    halt = () => { stop?.(); stop = null; screen.classList.remove('is-playing'); clearTimers(); };
    el.querySelector('#pv-play').addEventListener('click', () => {
      unlockSpeech();
      halt();
      ans.hidden = true;
      const seq = makeSequence({ digits: s.digits, count: Math.min(s.count, 5), minus: s.minus });
      screen.classList.add('is-playing');
      stop = speechPresenter(s)(screen, seq.nums, 0, () => {
        stop = null;
        screen.classList.remove('is-playing');
        ans.textContent = `= ${fmtBig(seq.total)}`;
        ans.hidden = false;
        later(() => { ans.hidden = true; }, 2500);
      });
    });
  }

  if (d.preview === 'task') {
    el.innerHTML = `
      <div class="pv-paper" id="pv-paper">
        <div class="task-body" id="pv-task"></div>
        <button type="button" class="pv-refresh" id="pv-refresh" aria-label="Show another example">${icon('refresh')}</button>
      </div>
      ${clockStrip()}`;
    start = () => { el.querySelector('#pv-task').innerHTML = d.sample(s); setClock(); };
    el.querySelector('#pv-refresh').addEventListener('click', () => start());
  }

  if (d.preview === 'calendar') {
    const names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    el.innerHTML = `
      <div class="pv-paper pv-cal">
        <p class="date mono" id="pv-date"></p>
        <div class="pv-week">${names.map((n, i) => `<span class="pv-day" data-wd="${(i + 1) % 7}"><b class="mono">${i + 1}</b>${n}</span>`).join('')}</div>
      </div>
      ${clockStrip()}`;
    const dateEl = el.querySelector('#pv-date');
    const cycle = () => {
      const y0 = Math.min(s.from, s.to);
      const y1 = Math.max(s.from, s.to);
      const dt = randomDate(y0, y1);
      dateEl.textContent = d.dateText(s, dt);
      el.querySelectorAll('.pv-day').forEach(x => x.classList.remove('on'));
      const show = () => el.querySelector(`.pv-day[data-wd="${dt.wd}"]`).classList.add('on');
      if (REDUCE) { show(); return; }
      later(show, 1100);
      later(cycle, 2600);
    };
    start = () => {
      el.querySelector('#pv-c1').textContent = `${Number(s.seconds) / 60 >= 1 ? `${Number(s.seconds) / 60}:00` : s.seconds}`;
      el.querySelector('#pv-time').textContent = `${Math.min(s.from, s.to)}–${Math.max(s.from, s.to)}`;
      cycle();
    };
    halt = clearTimers;
  }

  if (d.preview === 'sprint') {
    el.innerHTML = `
      <div class="pv-paper"><p class="expr mono"><span id="pv-q"></span> <span class="pv-ans" id="pv-a"></span></p></div>
      ${clockStrip()}`;
    const qEl = el.querySelector('#pv-q');
    const aEl = el.querySelector('#pv-a');
    const cycle = () => {
      const q = d.question(s);
      qEl.textContent = `${q.a} ${q.sym} ${q.b}`;
      aEl.textContent = REDUCE ? `= ${q.ans}` : '';
      if (REDUCE) return;
      later(() => { aEl.textContent = `= ${q.ans}`; }, 800);
      later(cycle, 1700);
    };
    start = () => {
      const sec = Number(s.seconds);
      el.querySelector('#pv-c1').textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
      el.querySelector('#pv-time').textContent = d.summary(s).split(' · ')[1] || '';
      cycle();
    };
    halt = clearTimers;
  }

  if (d.preview === 'worldcup') {
    el.innerHTML = `<div class="pv-paper pv-wc" id="pv-wc"></div>${clockStrip()}`;
    const box = el.querySelector('#pv-wc');
    let k = 0;
    const cycle = () => {
      box.innerHTML = stationsHTML({ now: k, length: s.length, gold: true });
      if (REDUCE) return;
      k = (k + 1) % ROUNDS.length;
      later(cycle, 1300);
    };
    start = () => {
      const mins = ROUNDS.reduce((t, r) => t + (s.length === 'short' ? r.short : r.full), 0);
      el.querySelector('#pv-c1').textContent = `${mins}:00`;
      el.querySelector('#pv-time').textContent = 'max 400 points';
      k = 0;
      cycle();
    };
    halt = clearTimers;
  }

  return api;
}

/* ---------- controls ---------- */

const CTL_ICON = { digits: 'hash', count: 'list', speed: 'clock', look: 'eye', sound: 'sound', mode: 'play', voice: 'user', range: 'sliders', stepper: 'hash', seg: 'sliders', checks: 'hash', color: 'eye', size: 'hash', font: 'keyboard' };
const label = (f, forId) => `<p class="ctl-label">${icon(f.icon || CTL_ICON[f.type])}${forId ? `<label for="${forId}">${f.label}</label>` : `<span>${f.label}</span>`}</p>`;
const groupLabel = (f, id) => `<p class="ctl-label" id="${id}">${icon(f.icon || CTL_ICON[f.type])}<span>${f.label}</span></p>`;
const pressAll = (root, sel, test) => root.querySelectorAll(sel).forEach(b => b.setAttribute('aria-pressed', String(test(b.dataset.v))));

function buildControls(form, d, s, changed) {
  form.innerHTML = '';
  const make = f => {
    const el = CTL[f.type](f, s, changed, d);
    el._field = f;
    el.classList.add('ctl', `ctl-${f.type}`);
    return el;
  };
  const main = html('<div class="ctl-grid"></div>');
  d.fields.filter(f => !f.advanced).forEach(f => main.append(make(f)));
  form.append(main);
  const adv = d.fields.filter(f => f.advanced);
  if (adv.length) {
    const box = html(`<details class="advanced"${store.getPref('advanced', false) ? ' open' : ''}>
      <summary>${icon('sliders')}<span>Advanced settings</span></summary><div class="ctl-grid"></div></details>`);
    adv.forEach(f => box.querySelector('.ctl-grid').append(make(f)));
    box.addEventListener('toggle', () => store.setPref('advanced', box.open));
    form.append(box);
  }
}

/** One trapezoid per slot: rises during fade-in, flat while fully visible, falls during fade-out, then a blank gap. */
function slotPath(show, fade, mode, slots, W, top, base) {
  let p = '';
  for (let k = 0; k < slots; k++) {
    const x0 = k * W;
    const v = (W * show) / 100;
    const f = mode === 'cut' ? 0 : (v * fade) / 100;
    const fi = mode === 'inout' ? f : 0;
    p += `M${x0} ${base}L${x0 + fi} ${top}L${x0 + v - f} ${top}L${x0 + v} ${base}Z`;
  }
  return p;
}
const profileIcon = mode => `<svg class="profile" viewBox="0 0 44 22" aria-hidden="true"><path d="${slotPath(75, 35, mode, 1, 44, 3, 19)}"/><path class="base" d="M0 19.5H44"/></svg>`;

const CTL = {
  digits(f, s, changed, d) {
    const lid = `l-${d.id}-${f.key}`;
    const el = html(`<div role="group" aria-labelledby="${lid}">
      <p class="ctl-label" id="${lid}">${icon('hash')}<span>${f.label}</span><span class="ctl-example mono"></span></p>
      <div class="seg-bar">${range(f.min, f.max).map(n => `<button type="button" class="seg-btn mono" data-v="${n}" aria-label="${n} digit${n > 1 ? 's' : ''}">${n}</button>`).join('')}</div></div>`);
    el.querySelectorAll('.seg-btn').forEach(b => b.addEventListener('click', () => { s[f.key] = Number(b.dataset.v); changed(); }));
    el._sync = () => {
      pressAll(el, '.seg-btn', v => Number(v) === s[f.key]);
      el.querySelector('.ctl-example').textContent = `e.g. ${SAMPLE[s[f.key]]}`;
    };
    return el;
  },

  count(f, s, changed, d) {
    const id = `c-${d.id}-${f.key}`;
    const el = html(`<div>${label(f, id)}
      <div class="count-row"><input type="range" id="${id}" min="${f.min}" max="${f.max}" step="1"><output class="big mono" for="${id}"></output></div>
      <div class="dots dots-static" aria-hidden="true"></div></div>`);
    const input = el.querySelector('input');
    const out = el.querySelector('output');
    const dots = el.querySelector('.dots');
    input.addEventListener('input', () => { s[f.key] = Number(input.value); changed(); });
    el._sync = () => {
      input.value = s[f.key];
      out.textContent = s[f.key];
      if (dots.childElementCount !== s[f.key]) dots.innerHTML = '<i></i>'.repeat(s[f.key]);
    };
    return el;
  },

  speed(f, s, changed, d) {
    const id = `c-${d.id}-speed`;
    const MIN = 0.05;
    const MAX = 2.5;
    // the slider grows to the right like the number: left is fast, right is slow
    const toX = iv => Math.round((1000 * Math.log(iv / MIN)) / Math.log(MAX / MIN));
    const toIv = x => { const v = MIN * (MAX / MIN) ** (x / 1000); return v >= 0.1 ? Math.round(v * 100) / 100 : Math.round(v * 200) / 200; };
    const el = html(`<div>${label(f, `${id}-iv`)}
      <div class="speed-row">
        <div class="stepper"><button type="button" class="step" data-d="-1" aria-label="0.1 seconds less">−</button>
          <input id="${id}-iv" class="mono" type="number" inputmode="decimal" min="0" max="10" step="0.1">
          <button type="button" class="step" data-d="1" aria-label="0.1 seconds more">+</button></div>
        <span class="speed-unit">s per number</span>
      </div>
      <input type="range" id="${id}" min="0" max="1000" step="1" aria-label="Seconds per number">
      <div class="range-ends"><span>fast</span><span>slow</span></div></div>`);
    const slider = el.querySelector(`#${id}`);
    const input = el.querySelector(`#${id}-iv`);
    const stepBy = dir => {
      const t = s.interval * 10;
      const v = dir > 0 ? (Math.floor(t + 1e-6) + 1) / 10 : (Math.ceil(t - 1e-6) - 1) / 10;
      s.interval = clamp(Math.round(v * 100) / 100, MIN, 10);
      changed();
    };
    el.querySelectorAll('.step').forEach(b => b.addEventListener('click', () => stepBy(Number(b.dataset.d))));
    slider.addEventListener('input', () => { s.interval = toIv(Number(slider.value)); changed(); });
    input.addEventListener('input', () => { const v = Number(input.value); if (input.value !== '' && v > 0 && v <= 10) { s.interval = Math.max(MIN, v); changed(); } });
    input.addEventListener('change', () => { s.interval = clamp(Number(input.value) || s.interval, MIN, 10); changed(); });
    el._sync = () => {
      slider.value = toX(clamp(s.interval, MIN, MAX));
      if (document.activeElement !== input) input.value = String(Number(s.interval.toFixed(3)));
    };
    return el;
  },

  color(f, s, changed, d) {
    const lid = `l-${d.id}-color`;
    const el = html(`<div role="group" aria-labelledby="${lid}">${groupLabel(f, lid)}
      <div class="picks swatch-picks">${Object.entries(FLASH_COLORS).map(([k, c]) => `<button type="button" class="swatch" data-v="${k}" style="--sw-bg:${c.bg};--sw-ink:${c.ink}" aria-label="${c.name}"><span class="mono">47</span><em>${c.name}</em></button>`).join('')}</div></div>`);
    el.querySelectorAll('.swatch').forEach(b => b.addEventListener('click', () => { s.color = b.dataset.v; changed(); }));
    el._sync = () => pressAll(el, '.swatch', v => v === s.color);
    return el;
  },

  size(f, s, changed, d) {
    const lid = `l-${d.id}-size`;
    const el = html(`<div role="group" aria-labelledby="${lid}">${groupLabel(f, lid)}
      <div class="picks size-picks">${Object.entries(FLASH_SIZES).map(([k, z]) => `<button type="button" class="pick size-pick" data-v="${k}" aria-label="Size ${z.name}"><span class="mono" style="font-size:${Math.round(12 + z.k * 14)}px">47</span><em>${z.name}</em></button>`).join('')}</div></div>`);
    el.querySelectorAll('.size-pick').forEach(b => b.addEventListener('click', () => { s.size = b.dataset.v; changed(); }));
    el._sync = () => pressAll(el, '.size-pick', v => v === s.size);
    return el;
  },

  font(f, s, changed, d) {
    const lid = `l-${d.id}-font`;
    const el = html(`<div role="group" aria-labelledby="${lid}">${groupLabel(f, lid)}
      <div class="picks font-picks">${Object.entries(FLASH_FONTS).map(([k, ff]) => `<button type="button" class="pick font-pick" data-v="${k}" aria-label="Font ${ff.name}"><span style="font-family:${ff.css}">47</span><em>${ff.name}</em></button>`).join('')}</div></div>`);
    el.querySelectorAll('.font-pick').forEach(b => b.addEventListener('click', () => { s.font = b.dataset.v; changed(); }));
    el._sync = () => pressAll(el, '.font-pick', v => v === s.font);
    return el;
  },

  look(f, s, changed, d) {
    const lid = `l-${d.id}-look`;
    const opts = [['cut', 'Cut'], ['out', 'Fade out'], ['inout', 'Fade in + out']];
    const el = html(`<div role="group" aria-labelledby="${lid}">${groupLabel(f, lid)}
      <div class="picks trans-picks">${opts.map(([v, l]) => `<button type="button" class="pick trans" data-v="${v}">${profileIcon(v)}<span>${l}</span></button>`).join('')}</div>
      <svg class="slots" viewBox="0 0 300 74" role="img" aria-label="How each number appears over time">
        <path class="slot-fill"/><path class="slot-base" d="M0 62.5H300"/>
        ${['47', '12', '35'].map((n, k) => `<text class="slot-num" data-k="${k}" y="46">${n}</text>`).join('')}
      </svg>
      <div class="mini-ranges">
        <label class="mini-range"><span>On screen</span><input type="range" min="40" max="100" step="5" data-k="show"><output class="mono"></output></label>
        <label class="mini-range"><span>Fade</span><input type="range" min="10" max="50" step="5" data-k="fadeLen"><output class="mono"></output></label>
      </div></div>`);
    el.querySelectorAll('.trans').forEach(b => b.addEventListener('click', () => { s.transition = b.dataset.v; changed(); }));
    el.querySelectorAll('input[type=range]').forEach(inp => inp.addEventListener('input', () => { s[inp.dataset.k] = Number(inp.value); changed(); }));
    const fill = el.querySelector('.slot-fill');
    el._sync = () => {
      pressAll(el, '.trans', v => v === s.transition);
      fill.setAttribute('d', slotPath(s.show, s.fadeLen, s.transition, 3, 100, 10, 62));
      el.querySelectorAll('.slot-num').forEach(t => t.setAttribute('x', String(Number(t.dataset.k) * 100 + s.show / 2)));
      el.querySelectorAll('.mini-range').forEach(m => {
        const inp = m.querySelector('input');
        inp.value = s[inp.dataset.k];
        m.querySelector('output').textContent = `${s[inp.dataset.k]}%`;
        const off = inp.dataset.k === 'fadeLen' && s.transition === 'cut';
        inp.disabled = off;
        m.classList.toggle('is-off', off);
      });
    };
    return el;
  },

  sound(f, s, changed, d) {
    const lid = `l-${d.id}-sound`;
    const opts = [['pick', 'Pick', 'pick'], ['wood', 'Wood', 'wood'], ['beep', 'Beep', 'wave'], ['off', 'Off', 'soundOff']];
    const el = html(`<div role="group" aria-labelledby="${lid}">${groupLabel(f, lid)}
      <div class="picks sound-picks">${opts.map(([v, l, ic]) => `<button type="button" class="pick snd" data-v="${v}">${icon(ic)}<span>${l}</span></button>`).join('')}</div>
      <label class="mini-range"><span>Volume</span><input type="range" min="5" max="100" step="5"><output class="mono"></output></label></div>`);
    const vol = el.querySelector('input');
    const sample = () => {
      if (s.sound === 'off') return;
      audio.unlock();
      const t = audio.clock() + 0.05;
      const gap = Math.min(Math.max(s.interval, 0.12), 0.5);
      [0, 1, 2].forEach(i => audio.play(s.sound, { at: t + i * gap, volume: s.volume / 100 }));
    };
    el.querySelectorAll('.snd').forEach(b => b.addEventListener('click', () => { s.sound = b.dataset.v; changed(); sample(); }));
    vol.addEventListener('input', () => { s.volume = Number(vol.value); changed(); });
    vol.addEventListener('change', sample);
    el._sync = () => {
      pressAll(el, '.snd', v => v === s.sound);
      vol.value = s.volume;
      vol.disabled = s.sound === 'off';
      el.querySelector('output').textContent = `${s.volume}%`;
    };
    return el;
  },

  mode(f, s, changed, d) {
    const lid = `l-${d.id}-mode`;
    const info = { practice: ['infinity', 'Practice', 'endless'], series: ['list', 'Series', ''], ladder: ['stairs', 'Speed ladder', '+10% each'] };
    const el = html(`<div role="group" aria-labelledby="${lid}">${groupLabel(f, lid)}
      <div class="picks mode-picks">${f.options.map(v => `<button type="button" class="pick mode" data-v="${v}">${icon(info[v][0])}<span class="mode-name">${info[v][1]}</span><span class="mode-meta mono">${info[v][2]}</span></button>`).join('')}</div>
      <div class="series-row"><span>Problems</span>
        <div class="stepper"><button type="button" class="step" data-d="-1" aria-label="Fewer problems">−</button><output class="mono"></output><button type="button" class="step" data-d="1" aria-label="More problems">+</button></div>
      </div></div>`);
    el.querySelectorAll('.mode').forEach(b => b.addEventListener('click', () => { s.mode = b.dataset.v; changed(); }));
    el.querySelectorAll('.series-row .step').forEach(b => b.addEventListener('click', () => { s.series = clamp(s.series + Number(b.dataset.d), 3, 50); changed(); }));
    el._sync = () => {
      pressAll(el, '.mode', v => v === s.mode);
      const meta = el.querySelector('.mode[data-v="series"] .mode-meta');
      if (meta) meta.textContent = `${s.series} problems`;
      el.querySelector('.series-row').hidden = s.mode !== 'series';
      el.querySelector('.series-row output').textContent = s.series;
    };
    return el;
  },

  toggle(f, s, changed, d) {
    const id = `c-${d.id}-${f.key}`;
    const el = html(`<div><label class="tog" for="${id}"><span class="tog-ico">${icon(f.icon || 'check')}</span><span class="tog-label">${f.label}</span>
      <input type="checkbox" role="switch" id="${id}"><span class="track" aria-hidden="true"></span></label></div>`);
    const input = el.querySelector('input');
    input.addEventListener('change', () => { s[f.key] = input.checked; changed(); });
    el._sync = () => { input.checked = !!s[f.key]; };
    return el;
  },

  stepper(f, s, changed, d) {
    const id = `c-${d.id}-${f.key}`;
    const el = html(`<div>${label(f, id)}
      <div class="stepper"><button type="button" class="step" data-d="-1" aria-label="${f.label}: less">−</button>
      <input id="${id}" class="mono" type="number" inputmode="numeric" min="${f.min}" max="${f.max}" step="1">
      <button type="button" class="step" data-d="1" aria-label="${f.label}: more">+</button></div></div>`);
    const input = el.querySelector('input');
    const set = v => { s[f.key] = clamp(Math.round(Number.isFinite(v) ? v : f.min), f.min, f.max); changed(); };
    el.querySelectorAll('.step').forEach(b => b.addEventListener('click', () => set(s[f.key] + Number(b.dataset.d))));
    input.addEventListener('input', () => { const v = Number(input.value); if (input.value !== '' && Number.isInteger(v) && v >= f.min && v <= f.max) { s[f.key] = v; changed(); } });
    input.addEventListener('change', () => set(Number(input.value)));
    el._sync = () => { if (document.activeElement !== input) input.value = s[f.key]; };
    return el;
  },

  seg(f, s, changed, d) {
    const lid = `l-${d.id}-${f.key}`;
    const el = html(`<div role="group" aria-labelledby="${lid}">${groupLabel(f, lid)}
      <div class="picks seg-picks">${f.options.map(([v, l]) => `<button type="button" class="pick mono" data-v="${v}">${l}</button>`).join('')}</div></div>`);
    el.querySelectorAll('.pick').forEach(b => b.addEventListener('click', () => { s[f.key] = b.dataset.v; changed(); }));
    el._sync = () => pressAll(el, '.pick', v => v === s[f.key]);
    return el;
  },

  checks(f, s, changed, d) {
    const lid = `l-${d.id}-ops`;
    const el = html(`<div role="group" aria-labelledby="${lid}">${groupLabel(f, lid)}
      <div class="picks op-picks">${f.options.map(([k, c]) => `<button type="button" class="pick mono" data-v="${k}" aria-label="${k}">${c}</button>`).join('')}</div></div>`);
    el.querySelectorAll('.pick').forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.v;
      s[k] = !s[k];
      if (!f.options.some(([key]) => s[key])) s[k] = true;
      changed();
    }));
    el._sync = () => pressAll(el, '.pick', v => !!s[v]);
    return el;
  },

  range(f, s, changed, d) {
    const id = `c-${d.id}-${f.key}`;
    const el = html(`<div>${label(f, id)}<div class="count-row"><input type="range" id="${id}" min="${f.min}" max="${f.max}" step="${f.step}"><output class="big mono" for="${id}"></output></div></div>`);
    const input = el.querySelector('input');
    input.addEventListener('input', () => { s[f.key] = Number(input.value); changed(); });
    el._sync = () => { input.value = s[f.key]; el.querySelector('output').textContent = f.format(s[f.key]); };
    return el;
  },

  voice(f, s, changed, d) {
    const id = `c-${d.id}-voice`;
    const el = html(`<div>${label(f, id)}<div class="voice-row"><select id="${id}"></select>
      <button type="button" class="btn btn-small btn-ghost" id="voice-test">${icon('play')}<span>Test</span></button></div></div>`);
    const sel = el.querySelector('select');
    const fill = () => {
      if (!hasSpeech()) {
        sel.innerHTML = '<option>Not available in this browser</option>';
        sel.disabled = true;
        el.querySelector('#voice-test').disabled = true;
        return;
      }
      const voices = speechVoices();
      sel.innerHTML = `<option value="">Device default</option>${voices.map(v => `<option value="${esc(v.voiceURI)}">${esc(v.name)} (${esc(v.lang)})</option>`).join('')}`;
      sel.value = voices.some(v => v.voiceURI === s.voice) ? s.voice : '';
    };
    fill();
    if (hasSpeech()) speechSynthesis.onvoiceschanged = fill;
    sel.addEventListener('change', () => { s.voice = sel.value; changed(); });
    el.querySelector('#voice-test').addEventListener('click', () => {
      if (!hasSpeech()) return;
      const v = speechVoices().find(x => x.voiceURI === s.voice);
      const lang = v?.lang || navigator.language || 'en-US';
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance([47n, -12n, 305n].map(n => sayText(n, lang)).join(', '));
      if (v) u.voice = v;
      u.lang = lang;
      u.rate = s.rate;
      speechSynthesis.speak(u);
    });
    return el;
  },
};

/* ---------- results chart ---------- */

function renderStats(d, s, el) {
  const list = store.sessions(d.id);
  const b = d.best(list, s);
  const recent = list.slice(0, 12).reverse();
  const vals = recent.map(e => d.metric(e));
  const max = d.metricMax || Math.max(1, ...vals);
  const unit = d.metricMax === 100 ? '%' : '';
  el.innerHTML = `
    <h2 id="stats-title">${icon('chart')}<span>Your results</span></h2>
    <div class="stats-row">
      <div class="stat">
        <p class="stat-value mono${b ? '' : ' is-empty'}">${b ? esc(b.value) : icon('star')}</p>
        <p class="stat-label">${b ? esc(b.label) : 'Your best at this setup'}</p>
      </div>
      <figure class="bars-fig">
        <figcaption class="bars-cap">Last ${recent.length || ''} runs · ${d.metricLabel}</figcaption>
        <div class="bars-plot">
          <span class="bars-max mono">${recent.length ? `${max}${unit}` : ''}</span>
          <div class="bars">${recent.length
            ? recent.map((e, i) => `<div class="bar-slot${i > recent.length - 4 ? ' tip-left' : ''}" tabindex="0" data-tip="${esc(d.entryText(e))} · ${esc(when(e.t))}" aria-label="${esc(d.entryText(e))}"><div class="bar" style="height:${Math.max(3, (vals[i] / max) * 100)}%"></div></div>`).join('')
            : `${[38, 55, 47, 70, 62, 80, 74, 88].map(h => `<div class="bar-slot is-ghost"><div class="bar" style="height:${h}%"></div></div>`).join('')}<p class="bars-empty">Finish a run and it shows up here</p>`}</div>
        </div>
      </figure>
    </div>`;
}

route();
