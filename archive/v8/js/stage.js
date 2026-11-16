// The full-screen layer every run plays on. Dark for flash and listening
// (like a championship monitor), page-coloured for written tasks.
import * as audio from './audio.js';
import { t } from './i18n.js';

const root = document.getElementById('stage');

export function openStage({ dark = false, title = '', onQuit }) {
  const cleanups = [];
  root.innerHTML = `
    <div class="stage-bar">
      <p class="stage-title">${title}</p>
      <p class="stage-status mono" aria-live="polite"></p>
      <button type="button" class="stage-quit" id="stage-quit">${t('Quit')} <kbd>Esc</kbd></button>
    </div>
    <div class="stage-body"></div>`;
  root.classList.toggle('is-dark', dark);
  root.hidden = false;
  document.documentElement.classList.add('is-playing');

  const statusEl = root.querySelector('.stage-status');
  const api = {
    root,
    body: root.querySelector('.stage-body'),
    setStatus(text) { statusEl.textContent = text; },
    on(target, ev, fn, opts) {
      target.addEventListener(ev, fn, opts);
      cleanups.push(() => target.removeEventListener(ev, fn, opts));
    },
    defer(fn) { cleanups.push(fn); },
    close() {
      while (cleanups.length) cleanups.pop()();
      root.hidden = true;
      root.innerHTML = '';
      root.removeAttribute('style');
      document.documentElement.classList.remove('is-playing');
    },
  };

  root.querySelector('#stage-quit').addEventListener('click', () => onQuit());
  api.on(document, 'keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); onQuit(); }
  });

  // Keep the screen awake during a run where the browser allows it.
  let lock = null;
  const requestLock = async () => {
    try { lock = await navigator.wakeLock?.request('screen'); } catch { lock = null; }
  };
  requestLock();
  api.on(document, 'visibilitychange', () => { if (document.visibilityState === 'visible' && !root.hidden) requestLock(); });
  api.defer(() => { lock?.release?.().catch(() => {}); });

  return api;
}

/**
 * Three dots light up one by one, then `done` runs. Returns a cancel function.
 * `text` replaces the default "Ready" line (the World Cup start command, for example).
 */
export function countdown(el, done, { volume = 0, text = t('Ready') } = {}) {
  el.hidden = false;
  el.innerHTML = `<p class="countdown-text">${text}</p><div class="countdown-dots"><i></i><i></i><i></i></div>`;
  const dots = [...el.querySelectorAll('i')];
  const step = 420;
  const timers = dots.map((d, i) => setTimeout(() => {
    d.classList.add('on');
    if (volume) audio.play('tick', { volume });
  }, 150 + i * step));
  timers.push(setTimeout(() => { el.hidden = true; done(); }, 150 + dots.length * step));
  return () => { timers.forEach(clearTimeout); el.hidden = true; };
}
