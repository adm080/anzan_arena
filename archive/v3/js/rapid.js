// One question after another until the clock runs out: calendar dates and the interview sprint.
import { openStage, countdown } from './stage.js';
import * as audio from './audio.js';
import { mmss, parseIntInput, esc, plural } from './util.js';
import { addSession } from './storage.js';
import { flame, replay, burst, isMilestone } from './fx.js';

// Buttons follow the World Cup convention 1 = Monday ... 7 = Sunday (JS weekday numbers in data-wd).
const DAYS = [['Mon', 1], ['Tue', 2], ['Wed', 3], ['Thu', 4], ['Fri', 5], ['Sat', 6], ['Sun', 0]];

/**
 * cfg = { seconds, input: 'weekday' | 'number', feedback, make() -> { html, answer, label, answerText },
 *         score(log) -> { score, line, extra }, key }
 */
export function startRapid(def, cfg, ctx) {
  const { onExit } = ctx;
  const log = [];
  let q = null;
  let qStart = 0;
  let t0 = 0;
  let timer = 0;
  let running = false;
  let ended = false;
  let cancelStart = null;
  let streak = 0;

  const stage = openStage({ dark: false, title: def.name, onQuit: () => (running ? finish('quit') : leave()) });
  stage.body.innerHTML = `
    <div class="rapid">
      <div class="rapid-top">
        <p class="timer mono" id="timer" aria-label="Time left">${mmss(cfg.seconds)}</p>
        ${cfg.feedback ? `<p class="run-streak" id="run-streak" hidden>${flame()}<b class="mono">0</b></p>` : ''}
        <p class="rapid-score">Answered <b class="mono" id="count">0</b></p>
      </div>
      <div class="countdown countdown-page" hidden></div>
      <div class="rapid-q" id="q" aria-live="polite" hidden></div>
      ${cfg.input === 'weekday'
        ? `<div class="weekdays" id="pad" hidden>${DAYS.map(([name, wd], i) => `<button type="button" class="day" data-wd="${wd}"><kbd>${i + 1}</kbd><span>${name}</span></button>`).join('')}</div>`
        : `<div class="rapid-input" id="pad" hidden><label for="rapid-input" class="sr-only">Answer</label><input id="rapid-input" class="mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" placeholder="Type the answer"></div>`}
      <p class="hint rapid-hint" id="rapid-hint">${cfg.input === 'weekday' ? 'Keys 1 to 7 answer Monday to Sunday.' : 'The next problem appears as soon as your answer is right.'}</p>
      <section class="sheet-results" id="results" hidden></section>
    </div>`;
  const $ = sel => stage.body.querySelector(sel);
  const timerEl = $('#timer');
  const countEl = $('#count');
  const qEl = $('#q');
  const pad = $('#pad');
  const results = $('#results');
  const input = $('#rapid-input');

  function nextQ() {
    q = cfg.make();
    qEl.innerHTML = q.html;
    qStart = performance.now();
    if (input) { input.value = ''; input.focus(); }
  }

  function record(given, ok) {
    log.push({ q, given, ok, ms: performance.now() - qStart });
    countEl.textContent = log.length;
    if (cfg.feedback) {
      const box = $('#run-streak');
      if (ok) {
        streak++;
        if (streak >= 2) {
          box.hidden = false;
          box.classList.remove('is-broken');
          box.querySelector('b').textContent = streak;
          replay(box, 'is-bump');
          if (isMilestone(streak)) { burst(box, { count: 14, spread: 54 }); audio.play('streak', { volume: 0.4 }); }
        }
      } else {
        if (streak >= 2) {
          box.classList.add('is-broken');
          replay(box, 'is-shake');
          setTimeout(() => { if (box.classList.contains('is-broken')) box.hidden = true; }, 700);
        }
        streak = 0;
      }
      qEl.classList.remove('is-ok', 'is-bad');
      void qEl.offsetWidth; // restart the flash animation
      qEl.classList.add(ok ? 'is-ok' : 'is-bad');
    }
    nextQ();
  }

  if (cfg.input === 'weekday') {
    pad.addEventListener('click', e => {
      const b = e.target.closest('.day');
      if (b && running) record(Number(b.dataset.wd), Number(b.dataset.wd) === q.answer);
    });
    stage.on(document, 'keydown', e => {
      if (!running || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = Number(e.key);
      if (k >= 1 && k <= 7) {
        e.preventDefault();
        const wd = DAYS[k - 1][1];
        const btn = pad.querySelector(`[data-wd="${wd}"]`);
        btn.classList.add('is-pressed');
        setTimeout(() => btn.classList.remove('is-pressed'), 120);
        record(wd, wd === q.answer);
      }
    });
  } else {
    input.addEventListener('input', () => {
      if (!running) return;
      const v = parseIntInput(input.value);
      if (v !== null && v === q.answer) record(v, true);
    });
  }

  function tick() {
    const left = cfg.seconds - (performance.now() - t0) / 1000;
    timerEl.textContent = mmss(left);
    timerEl.classList.toggle('is-low', left <= 10);
    if (left <= 0) finish('time');
  }

  function begin() {
    cancelStart = countdown($('.countdown'), () => {
      cancelStart = null;
      running = true;
      qEl.hidden = false;
      pad.hidden = false;
      t0 = performance.now();
      timer = setInterval(tick, 100);
      nextQ();
    }, { volume: 0.4, text: cfg.startText || 'Ready' });
  }

  function finish(reason) {
    if (ended) return;
    ended = true;
    running = false;
    clearInterval(timer);
    if (reason === 'quit' && !log.length) return leave();
    if (reason === 'time') audio.play('signal', { volume: 0.5 });
    const used = Math.min(cfg.seconds, (performance.now() - t0) / 1000);
    const { score, line, extra = '' } = cfg.score(log);
    addSession(def.id, { t: Date.now(), score, correct: log.filter(r => r.ok).length, wrong: log.filter(r => !r.ok).length, seconds: cfg.seconds, used: Math.round(used), key: cfg.key });
    qEl.hidden = true;
    pad.hidden = true;
    $('#rapid-hint').hidden = true;
    stage.setStatus(reason === 'time' ? 'Time is up' : 'Finished');
    results.innerHTML = `
      <div class="score-head">
        <p class="summary-big mono">${score}</p>
        <p class="summary-line">${line}</p>
        <p class="summary-meta mono">${plural(log.length, 'answer')} in ${mmss(used)}</p>
      </div>
      ${extra}
      <div class="verdict-actions">
        ${ctx.chain
          ? `<button type="button" class="btn btn-ghost" data-act="settings">End World Cup</button>
             <button type="button" class="btn btn-accent" data-act="again">${ctx.chain.nextLabel} <kbd>Enter</kbd></button>`
          : `<button type="button" class="btn btn-ghost" data-act="settings">Change settings</button>
             <button type="button" class="btn btn-accent" data-act="again">Try again</button>`}
      </div>`;
    results.hidden = false;
    results.querySelector('[data-act="settings"]').addEventListener('click', leave);
    const again = results.querySelector('[data-act="again"]');
    again.addEventListener('click', () => {
      stage.close();
      if (ctx.chain) ctx.chain.onNext({ score, correct: log.filter(r => r.ok).length, wrong: log.filter(r => !r.ok).length });
      else startRapid(def, cfg, ctx);
    });
    again.focus();
  }

  function leave() {
    clearInterval(timer);
    cancelStart?.();
    stage.close();
    onExit();
  }

  stage.defer(() => clearInterval(timer));
  begin();
}

/** Results helpers shared by the rapid events. */
export function listTable(rows, head) {
  if (!rows.length) return '';
  return `<div class="table-wrap"><table class="results"><thead><tr>${head.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(r => `<tr class="${r.cls || ''}">${r.cells.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
export { esc };
