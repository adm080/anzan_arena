// App shell: hash routing, the home page, each event's settings page and the settings form builder.
import { GROUPS, DISCIPLINES, byId } from './disciplines.js';
import * as store from './storage.js';
import * as audio from './audio.js';
import { speechVoices, hasSpeech, sayText } from './anzan.js';
import { clamp, esc, when, fmtSec } from './util.js';

const SITE = 'Anzan Arena';
const app = document.getElementById('app');
let cleanupView = null;

const html = str => {
  const t = document.createElement('template');
  t.innerHTML = str.trim();
  return t.content.firstElementChild;
};
const isPlaying = () => document.documentElement.classList.contains('is-playing');

/* ---------- global sound switch ---------- */

const soundBtn = document.getElementById('sound-toggle');
function syncSound() {
  const on = !audio.isMuted();
  soundBtn.setAttribute('aria-pressed', String(on));
  soundBtn.querySelector('.label').textContent = on ? 'Sound on' : 'Sound off';
}
audio.setMuted(store.getPref('muted', false));
syncSound();
soundBtn.addEventListener('click', () => {
  audio.setMuted(!audio.isMuted());
  store.setPref('muted', audio.isMuted());
  if (!audio.isMuted()) { audio.unlock(); audio.play('pick', { volume: 0.6 }); }
  syncSound();
});

/* ---------- routing ---------- */

function route() {
  cleanupView?.();
  cleanupView = null;
  const d = byId(location.hash.slice(1));
  if (d) renderSetup(d);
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
        <p class="eyebrow"><span lang="ja">暗算</span> · mental calculation</p>
        <h1>Train for mental arithmetic contests</h1>
        <p class="lede">Flash anzan, listening rounds and the World Cup events, with the digit counts, timing and scoring the contests use. Change any of it to suit your level.</p>
        <div class="hero-actions">
          <a class="btn btn-accent btn-big" href="#flash-anzan">Start flash anzan</a>
          <a class="btn btn-big" href="#mcwc-addition">World Cup addition</a>
        </div>
      </div>
      <figure class="demo">
        <div class="demo-screen" aria-hidden="true"><span class="demo-num mono" id="demo-num">47</span></div>
        <figcaption class="demo-cap">
          <span class="mono">2 digits · 30 numbers · 0.50 s each</span>
          <span>Number <b class="mono" id="demo-count">1</b> of 30, running total <b class="mono" id="demo-sum">47</b></span>
        </figcaption>
      </figure>
    </section>
    ${GROUPS.map(groupHTML).join('')}
    <footer class="foot wrap">
      <p>Formats follow the Mental Calculation World Cup 2024 rulebook, the Japan Flash Anzan Association’s record list, the 2025 All Japan Soroban Championship rules, and published descriptions of UCMAS and Memoriad. This is an independent practice site, so results here are not official records.</p>
      <p>Your settings and results are kept in this browser only.</p>
    </footer>`;
  cleanupView = startDemo();
}

function groupHTML(g) {
  const list = DISCIPLINES.filter(d => d.group === g.id);
  return `
    <section class="group wrap" aria-labelledby="g-${g.id}">
      <header class="group-head">
        <h2 id="g-${g.id}">${g.title}</h2>
        <p>${g.blurb}</p>
      </header>
      <div class="events events-${list.length}">${list.map(cardHTML).join('')}</div>
    </section>`;
}

function cardHTML(d) {
  const s = store.loadSettings(d.id, d.defaults);
  const list = store.sessions(d.id);
  const best = list.length ? (d.bestText(list, s) || `Last: ${d.entryText(list[0])}`) : '';
  return `
    <a class="event" href="#${d.id}">
      <span class="event-head">
        <span class="event-name">${d.name}</span>
        ${d.native ? `<span class="native" lang="ja">${d.native}</span>` : ''}
      </span>
      <span class="event-format mono">${d.format}</span>
      <span class="event-blurb">${d.blurb}</span>
      <span class="event-best${best ? '' : ' is-empty'}">${best ? esc(best) : 'Not played yet'}</span>
    </a>`;
}

/** The hero's small flash screen: slow, silent, and still when reduced motion is on. */
function startDemo() {
  const num = document.getElementById('demo-num');
  const sumEl = document.getElementById('demo-sum');
  const countEl = document.getElementById('demo-count');
  if (!num || matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  let sum = 47;
  let k = 1;
  let swap = 0;
  const iv = setInterval(() => {
    num.classList.add('is-out');
    swap = setTimeout(() => {
      if (k >= 30) { sum = 0; k = 0; }
      let n;
      do { n = 10 + Math.floor(Math.random() * 90); } while (String(n) === num.textContent);
      sum += n;
      k++;
      num.textContent = n;
      sumEl.textContent = sum;
      countEl.textContent = k;
      num.classList.remove('is-out');
    }, 180);
  }, 1000);
  return () => { clearInterval(iv); clearTimeout(swap); };
}

/* ---------- event setup page ---------- */

function renderSetup(d) {
  const s = store.loadSettings(d.id, d.defaults);
  const group = GROUPS.find(g => g.id === d.group);
  app.innerHTML = `
    <div class="setup wrap">
      <a class="back" href="#">← All events</a>
      <header class="setup-head">
        <p class="eyebrow">${group.title}</p>
        <h1>${d.name}${d.native ? ` <span class="native" lang="ja">${d.native}</span>` : ''}</h1>
        <p class="lede">${d.about}</p>
        <dl class="facts">${d.facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
      </header>
      <div class="setup-grid">
        <form class="settings" id="settings" novalidate></form>
        <aside class="side">
          <div class="launch" id="launch">
            <p class="label">Your setup</p>
            <p class="summary mono" id="summary"></p>
            <button class="btn btn-accent btn-big" type="button" id="start">Start <kbd>Enter</kbd></button>
          </div>
          <section class="history" id="history" aria-labelledby="history-title"></section>
        </aside>
      </div>
    </div>`;

  const form = app.querySelector('#settings');
  const summaryEl = app.querySelector('#summary');
  const historyEl = app.querySelector('#history');

  function refresh() {
    store.saveSettings(d.id, s);
    summaryEl.textContent = d.summary(s);
    form.querySelectorAll('[data-field]').forEach(row => {
      const f = row._field;
      row.hidden = f.showIf ? !f.showIf(s) : false;
      if (f.disableIf) {
        const off = !!f.disableIf(s);
        row.classList.toggle('is-disabled', off);
        row.querySelectorAll('input, select, button').forEach(x => { x.disabled = off; });
      }
      row._sync?.();
      if (typeof f.hint === 'function') row.querySelector('.hint').textContent = f.hint(s);
    });
    form.querySelectorAll('.preset').forEach(b => {
      const p = d.presets[Number(b.dataset.i)];
      b.setAttribute('aria-pressed', String(Object.entries(p.values).every(([k, v]) => s[k] === v)));
    });
    renderHistory(d, s, historyEl);
  }

  buildForm(form, d, s, refresh);
  refresh();

  const launch = () => {
    if (isPlaying()) return;
    audio.unlock();
    d.prepare?.();
    d.start(s, { onExit: () => renderHistory(d, s, historyEl) });
  };
  app.querySelector('#start').addEventListener('click', launch);
  form.addEventListener('submit', e => { e.preventDefault(); launch(); });
  const onKey = e => {
    if (e.key !== 'Enter' || isPlaying() || e.defaultPrevented) return;
    const t = e.target;
    if (t.closest?.('button, a, select, textarea, input')) return;
    e.preventDefault();
    launch();
  };
  document.addEventListener('keydown', onKey);
  cleanupView = () => document.removeEventListener('keydown', onKey);
}

function renderHistory(d, s, el) {
  const list = store.sessions(d.id);
  const best = d.bestText(list, s);
  el.innerHTML = `
    <h2 id="history-title">Your results</h2>
    ${best ? `<p class="best">${esc(best)}</p>` : ''}
    ${list.length
      ? `<ol class="recent">${list.slice(0, 6).map(e => `<li><span>${esc(d.entryText(e))}</span><time class="mono" datetime="${new Date(e.t).toISOString()}">${when(e.t)}</time></li>`).join('')}</ol>`
      : '<p class="empty">Results are saved in this browser after each run.</p>'}`;
}

/* ---------- settings form ---------- */

function buildForm(form, d, s, refresh) {
  form.innerHTML = '';
  if (d.presets?.length) {
    const fs = html(`<fieldset class="presets"><legend>Presets</legend><div class="preset-list"></div></fieldset>`);
    const list = fs.querySelector('.preset-list');
    d.presets.forEach((p, i) => {
      const b = html(`<button type="button" class="preset" data-i="${i}" id="preset-${d.id}-${i}"><span class="preset-name">${p.name}</span><span class="preset-format mono">${d.short({ ...s, ...p.values })}</span></button>`);
      b.addEventListener('click', () => {
        Object.assign(s, p.values);
        buildForm(form, d, s, refresh);
        refresh();
        form.querySelector(`#preset-${d.id}-${i}`)?.focus();
      });
      list.append(b);
    });
    form.append(fs);
  }
  const sections = [...new Set(d.fields.map(f => f.section))];
  for (const name of sections) {
    const fs = html(`<fieldset class="section"><legend>${name}</legend><div class="fields"></div></fieldset>`);
    const box = fs.querySelector('.fields');
    for (const f of d.fields.filter(x => x.section === name)) {
      const row = FIELD[f.type](f, s, refresh, d);
      row.dataset.field = f.key || f.type;
      row._field = f;
      box.append(row);
    }
    form.append(fs);
  }
}

const hintHTML = f => (f.hint ? `<p class="hint">${typeof f.hint === 'function' ? '' : f.hint}</p>` : '');

const FIELD = {
  stepper(f, s, changed, d) {
    const id = `f-${d.id}-${f.key}`;
    const row = html(`
      <div class="field">
        <label for="${id}">${f.label}</label>
        <div class="stepper">
          <button type="button" class="step" data-d="-1" aria-label="${f.label}: less">−</button>
          <input id="${id}" class="mono" type="number" inputmode="numeric" min="${f.min}" max="${f.max}" step="1" value="${s[f.key]}">
          <button type="button" class="step" data-d="1" aria-label="${f.label}: more">+</button>
        </div>
        ${hintHTML(f)}
      </div>`);
    const input = row.querySelector('input');
    const set = v => {
      s[f.key] = clamp(Math.round(Number.isFinite(v) ? v : f.min), f.min, f.max);
      input.value = s[f.key];
      changed();
    };
    row.querySelectorAll('.step').forEach(b => b.addEventListener('click', () => set(s[f.key] + Number(b.dataset.d))));
    input.addEventListener('input', () => {
      const v = Number(input.value);
      if (input.value !== '' && Number.isInteger(v) && v >= f.min && v <= f.max) { s[f.key] = v; changed(); }
    });
    input.addEventListener('change', () => set(Number(input.value)));
    row._sync = () => { if (document.activeElement !== input) input.value = s[f.key]; };
    return row;
  },

  range(f, s, changed, d) {
    const id = `f-${d.id}-${f.key}`;
    const row = html(`
      <div class="field">
        <label for="${id}">${f.label}</label>
        <div class="range"><input id="${id}" type="range" min="${f.min}" max="${f.max}" step="${f.step}" value="${s[f.key]}"><output for="${id}" class="mono"></output></div>
        ${hintHTML(f)}
      </div>`);
    const input = row.querySelector('input');
    const out = row.querySelector('output');
    const show = () => { out.textContent = f.format ? f.format(s[f.key]) : s[f.key]; };
    input.addEventListener('input', () => { s[f.key] = Number(input.value); show(); changed(); });
    show();
    row._sync = () => { input.value = s[f.key]; show(); };
    return row;
  },

  seg(f, s, changed, d) {
    const row = html(`
      <fieldset class="field">
        <legend>${f.label}</legend>
        <div class="seg">${f.options.map(([v, l]) => `<label class="seg-opt"><input type="radio" name="f-${d.id}-${f.key}" id="f-${d.id}-${f.key}-${v}" value="${v}"${s[f.key] === v ? ' checked' : ''}><span>${l}</span></label>`).join('')}</div>
        ${f.sample ? '<button type="button" class="btn btn-small btn-ghost sample">Play sample</button>' : ''}
        ${hintHTML(f)}
      </fieldset>`);
    row.querySelectorAll('input').forEach(r => r.addEventListener('change', () => {
      if (r.checked) { s[f.key] = r.value; changed(); }
    }));
    row.querySelector('.sample')?.addEventListener('click', () => {
      audio.unlock();
      if (s.sound === 'off') return;
      const t = audio.clock() + 0.05;
      [0, 1, 2, 3].forEach(i => audio.play(s.sound, { at: t + i * s.interval, volume: s.volume / 100 }));
    });
    return row;
  },

  toggle(f, s, changed, d) {
    const id = `f-${d.id}-${f.key}`;
    const row = html(`
      <div class="field field-toggle">
        <label class="switch" for="${id}">
          <input type="checkbox" role="switch" id="${id}"${s[f.key] ? ' checked' : ''}>
          <span class="track" aria-hidden="true"></span>
          <span class="switch-label">${f.label}</span>
        </label>
        ${hintHTML(f)}
      </div>`);
    const input = row.querySelector('input');
    input.addEventListener('change', () => { s[f.key] = input.checked; changed(); });
    row._sync = () => { input.checked = !!s[f.key]; };
    return row;
  },

  checks(f, s, changed, d) {
    const row = html(`
      <fieldset class="field">
        <legend>${f.label}</legend>
        <div class="checks">${f.options.map(([k, l]) => `<label class="check"><input type="checkbox" id="f-${d.id}-${k}"${s[k] ? ' checked' : ''}><span>${l}</span></label>`).join('')}</div>
        <p class="hint">Keep at least one switched on.</p>
      </fieldset>`);
    row.querySelectorAll('input').forEach((input, i) => input.addEventListener('change', () => {
      const k = f.options[i][0];
      s[k] = input.checked;
      if (!f.options.some(([key]) => s[key])) { s[k] = true; input.checked = true; }
      changed();
    }));
    return row;
  },

  /** Seconds per number and total time, linked: edit either one. */
  timing(f, s, changed, d) {
    const row = html(`
      <div class="field">
        <div class="timing">
          <div class="timing-cell">
            <label for="f-${d.id}-interval">Seconds per number</label>
            <div class="num-wrap"><input id="f-${d.id}-interval" class="mono" type="number" inputmode="decimal" min="0.03" max="10" step="0.01"><span class="unit">s</span></div>
          </div>
          <span class="timing-x mono" aria-hidden="true">× <span class="timing-count"></span> =</span>
          <div class="timing-cell">
            <label for="f-${d.id}-total">Total time</label>
            <div class="num-wrap"><input id="f-${d.id}-total" class="mono" type="number" inputmode="decimal" min="0.1" max="1000" step="0.01"><span class="unit">s</span></div>
          </div>
        </div>
        <div class="speed-chips" role="group" aria-label="Quick speeds">${[1, 0.8, 0.5, 0.3, 0.2].map(v => `<button type="button" class="chip-btn mono" data-iv="${v}">${fmtSec(v)}</button>`).join('')}</div>
        ${hintHTML(f)}
      </div>`);
    const iv = row.querySelector(`#f-${d.id}-interval`);
    const tot = row.querySelector(`#f-${d.id}-total`);
    const cnt = row.querySelector('.timing-count');
    const r = (x, p) => String(Number(x.toFixed(p)));
    const sync = () => {
      if (document.activeElement !== iv) iv.value = r(s.interval, 4);
      if (document.activeElement !== tot) tot.value = r(s.interval * s.count, 2);
      cnt.textContent = s.count;
    };
    iv.addEventListener('input', () => {
      const v = Number(iv.value);
      if (v >= 0.03 && v <= 10) { s.interval = v; tot.value = r(v * s.count, 2); changed(); }
    });
    tot.addEventListener('input', () => {
      const v = Number(tot.value);
      const per = v / s.count;
      if (v > 0 && per >= 0.03 && per <= 10) { s.interval = per; iv.value = r(per, 4); changed(); }
    });
    iv.addEventListener('change', () => { s.interval = clamp(Number(iv.value) || s.interval, 0.03, 10); sync(); changed(); });
    tot.addEventListener('change', () => { s.interval = clamp((Number(tot.value) || s.interval * s.count) / s.count, 0.03, 10); sync(); changed(); });
    row.querySelectorAll('[data-iv]').forEach(b => b.addEventListener('click', () => { s.interval = Number(b.dataset.iv); sync(); changed(); }));
    row._sync = sync;
    sync();
    return row;
  },

  voice(f, s, changed, d) {
    const row = html(`
      <div class="field">
        <label for="f-${d.id}-voice">Voice</label>
        <div class="voice-row">
          <select id="f-${d.id}-voice"></select>
          <button type="button" class="btn btn-small btn-ghost" id="voice-test">Hear a sample</button>
        </div>
        <p class="hint" id="voice-note"></p>
      </div>`);
    const sel = row.querySelector('select');
    const note = row.querySelector('#voice-note');
    const fill = () => {
      if (!hasSpeech()) {
        sel.innerHTML = '<option>Not available</option>';
        sel.disabled = true;
        row.querySelector('#voice-test').disabled = true;
        note.textContent = 'This browser cannot read numbers aloud. Try Chrome, Edge or Safari.';
        return;
      }
      const voices = speechVoices();
      sel.innerHTML = `<option value="">Device default</option>${voices.map(v => `<option value="${esc(v.voiceURI)}">${esc(v.name)} (${esc(v.lang)})</option>`).join('')}`;
      sel.value = voices.some(v => v.voiceURI === s.voice) ? s.voice : '';
      note.textContent = voices.length ? 'The voice’s language sets how numbers and “minus” are read.' : 'Voices are still loading. The device default will be used.';
    };
    fill();
    if (hasSpeech()) speechSynthesis.onvoiceschanged = fill;
    sel.addEventListener('change', () => { s.voice = sel.value; changed(); });
    row.querySelector('#voice-test').addEventListener('click', () => {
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
    row._sync = () => { if (hasSpeech() && sel.value !== s.voice) sel.value = s.voice; };
    return row;
  },
};

route();
