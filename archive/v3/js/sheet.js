// Written tasks against the clock: World Cup addition, multiplication, roots,
// Memoriad division and UCMAS-style visual anzan. One task on screen at a time,
// answers can be changed until time runs out, then everything is scored at once.
import { openStage, countdown } from './stage.js';
import * as audio from './audio.js';
import { mmss, esc, plural } from './util.js';
import { addSession } from './storage.js';

/**
 * cfg = {
 *   total: number of tasks, or Infinity for an endless sheet,
 *   seconds, make(i) -> { html, label, answerText, check(str) -> { ok, given, note } },
 *   inputMode, placeholder, startText, signals (World Cup time announcements),
 *   scoring: 'mcwc' (+1 right, -1 wrong, never below 0) or 'count', key
 * }
 */
export function startSheet(def, cfg, ctx) {
  const { onExit } = ctx;
  const finite = Number.isFinite(cfg.total);
  const tasks = [];
  const answers = [];
  const task = i => (tasks[i] ??= cfg.make(i));
  let idx = 0;
  let maxSeen = 0;
  let t0 = 0;
  let timer = 0;
  let cancelStart = null;
  let running = false;
  let ended = false;
  const announced = new Set();

  const stage = openStage({ dark: false, title: def.name, onQuit: () => (running ? finish('quit') : leave()) });
  stage.body.innerHTML = `
    <div class="sheet">
      <div class="sheet-top">
        <p class="timer mono" id="timer" aria-label="Time left">${mmss(cfg.seconds)}</p>
        ${finite && cfg.total <= 30 ? '<nav class="chips" id="chips" aria-label="Tasks"></nav>' : ''}
        <p class="toast" id="toast" role="status"></p>
      </div>
      <div class="countdown countdown-page" hidden></div>
      <article class="task" id="task" hidden>
        <p class="task-no" id="task-no"></p>
        <div class="task-body" id="task-body"></div>
      </article>
      <form class="sheet-form" id="sheet-form" hidden autocomplete="off" novalidate>
        <label for="sheet-input">Answer</label>
        <div class="answer-row">
          <input id="sheet-input" class="mono" type="text" inputmode="${cfg.inputMode || 'numeric'}" autocomplete="off" spellcheck="false" enterkeyhint="next" placeholder="${cfg.placeholder || ''}">
          <button class="btn btn-accent" type="submit">Next <kbd>Enter</kbd></button>
        </div>
        <p class="hint" id="sheet-hint">${cfg.hint || (finite ? 'Any order. Leave empty to skip.' : 'Leave empty to skip.')}</p>
        <div class="sheet-nav">
          ${finite ? '<button type="button" class="btn btn-ghost" id="prev">Previous</button>' : ''}
          <button type="button" class="btn btn-ghost" id="finish">Finish and score</button>
        </div>
      </form>
      <section class="sheet-results" id="results" hidden></section>
    </div>`;
  const $ = sel => stage.body.querySelector(sel);
  const timerEl = $('#timer');
  const chips = $('#chips');
  const toast = $('#toast');
  const taskEl = $('#task');
  const taskNo = $('#task-no');
  const taskBody = $('#task-body');
  const form = $('#sheet-form');
  const input = $('#sheet-input');
  const hint = $('#sheet-hint');
  const results = $('#results');

  function renderChips() {
    if (!chips) return;
    chips.innerHTML = Array.from({ length: cfg.total }, (_, i) =>
      `<button type="button" class="chip${i === idx ? ' is-current' : ''}${answers[i] ? ' is-done' : ''}" data-i="${i}" aria-label="Task ${i + 1}${answers[i] ? ', answered' : ''}"${i === idx ? ' aria-current="true"' : ''}>${i + 1}</button>`).join('');
  }
  chips?.addEventListener('click', e => {
    const b = e.target.closest('.chip');
    if (!b || !running) return;
    keep();
    go(Number(b.dataset.i));
  });

  function go(i) {
    idx = i;
    maxSeen = Math.max(maxSeen, i);
    const t = task(i);
    taskNo.textContent = finite ? `Task ${i + 1} of ${cfg.total}` : `Problem ${i + 1}`;
    taskBody.innerHTML = t.html;
    input.value = answers[i] || '';
    stage.setStatus(finite ? `${plural(answers.filter(Boolean).length, 'answer')} given` : `Problem ${i + 1}`);
    renderChips();
    input.focus();
  }

  function keep() {
    answers[idx] = input.value.trim();
  }

  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!running) return;
    keep();
    if (!finite) return go(idx + 1);
    if (idx < cfg.total - 1) return go(idx + 1);
    const open = answers.findIndex((a, i) => i < cfg.total && !a);
    const firstOpen = open === -1 && answers.length < cfg.total ? answers.length : open;
    if (firstOpen !== -1) return go(firstOpen);
    hint.textContent = 'All answered. Finish, or go back and check.';
    $('#finish').focus();
  });
  $('#prev')?.addEventListener('click', () => { if (running && idx > 0) { keep(); go(idx - 1); } });
  $('#finish').addEventListener('click', () => { if (running) finish('button'); });

  function say(text) {
    toast.textContent = text;
    toast.classList.add('is-on');
    setTimeout(() => toast.classList.remove('is-on'), 2600);
  }

  function tick() {
    const left = cfg.seconds - (performance.now() - t0) / 1000;
    timerEl.textContent = mmss(left);
    timerEl.classList.toggle('is-low', left <= 10);
    if (cfg.signals) {
      for (const [at, text] of [[300, '5 minutes left'], [60, '1 minute left'], [10, '10 seconds left']]) {
        if (cfg.seconds > at && left <= at && !announced.has(at)) {
          announced.add(at);
          audio.play('signal', { volume: 0.5 });
          say(text);
        }
      }
    }
    if (left <= 0) finish('time');
  }

  function begin() {
    form.hidden = true;
    taskEl.hidden = true;
    cancelStart = countdown($('.countdown'), () => {
      cancelStart = null;
      running = true;
      taskEl.hidden = false;
      form.hidden = false;
      t0 = performance.now();
      timer = setInterval(tick, 200);
      go(0);
    }, { volume: 0.4, text: cfg.startText || 'Ready' });
  }

  function finish(reason) {
    if (ended) return;
    ended = true;
    running = false;
    clearInterval(timer);
    cancelStart?.();
    keep();
    const used = Math.min(cfg.seconds, (performance.now() - t0) / 1000);
    const upto = finite ? cfg.total : maxSeen + 1;
    const rows = [];
    let correct = 0;
    let wrong = 0;
    for (let i = 0; i < upto; i++) {
      const t = task(i);
      const a = answers[i] || '';
      const r = a ? t.check(a) : null;
      if (r?.ok) correct++;
      else if (r) wrong++;
      rows.push({ i, t, a, r });
    }
    if (reason === 'quit' && !correct && !wrong) return leave();
    const score = cfg.scoring === 'mcwc' ? Math.max(0, correct - wrong) : correct;
    addSession(def.id, { t: Date.now(), score, correct, wrong, used: Math.round(used), seconds: cfg.seconds, key: cfg.key });
    if (reason === 'time') audio.play('signal', { volume: 0.5 });

    form.hidden = true;
    taskEl.hidden = true;
    timerEl.textContent = mmss(cfg.seconds - used);
    stage.setStatus(reason === 'time' ? 'Time is up' : 'Finished');
    if (chips) chips.hidden = true;
    const shown = finite ? rows : rows.filter(r => r.a);
    results.innerHTML = `
      <div class="score-head">
        <p class="summary-big mono">${score}</p>
        <p class="summary-line score-split"><span class="ok">✓ ${correct}</span><span class="bad">✗ ${wrong}</span>${cfg.scoring === 'mcwc' ? '<span class="muted">score = ✓ − ✗</span>' : ''}</p>
        <p class="summary-meta mono">${reason === 'time' ? 'Time is up' : 'Finished'} · ${mmss(used)} of ${mmss(cfg.seconds)} used</p>
      </div>
      ${shown.length ? `<div class="table-wrap"><table class="results">
        <thead><tr><th scope="col">#</th><th scope="col">Task</th><th scope="col">Your answer</th><th scope="col">Correct answer</th><th scope="col"><span class="sr-only">Result</span></th></tr></thead>
        <tbody>${shown.map(({ i, t, a, r }) => `<tr class="${!r ? 'is-blank' : r.ok ? 'is-ok' : 'is-bad'}">
          <td>${i + 1}</td><td class="task-label">${t.label}</td>
          <td>${a ? esc(r.given ?? a) : '<span class="muted">blank</span>'}${r?.note ? `<br><span class="muted small">${esc(r.note)}</span>` : ''}</td>
          <td>${t.answerText}</td><td>${!r ? '–' : r.ok ? '✓' : '✗'}</td></tr>`).join('')}</tbody>
      </table></div>` : '<p class="muted">No answers were given.</p>'}
      <div class="verdict-actions">
        ${ctx.chain
          ? `<button type="button" class="btn btn-ghost" data-act="settings">End World Cup</button>
             <button type="button" class="btn btn-accent" data-act="again">${ctx.chain.nextLabel} <kbd>Enter</kbd></button>`
          : `<button type="button" class="btn btn-ghost" data-act="settings">Change settings</button>
             <button type="button" class="btn btn-accent" data-act="again">Try again</button>`}
      </div>`;
    results.hidden = false;
    results.querySelector('[data-act="settings"]').addEventListener('click', leave);
    results.querySelector('[data-act="again"]').addEventListener('click', () => {
      stage.close();
      if (ctx.chain) ctx.chain.onNext({ score, correct, wrong });
      else startSheet(def, { ...cfg }, ctx);
    });
    results.querySelector('[data-act="again"]').focus();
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
