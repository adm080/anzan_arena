// Flash and listening anzan: numbers arrive one at a time, the player gives the total.
// One run engine; the "presenter" decides how numbers arrive (on screen or spoken).
import { openStage, countdown } from './stage.js';
import * as audio from './audio.js';
import { makeSequence, digitsHTML, fmtBig, parseIntInput, fmtSec, esc } from './util.js';
import { addSession, recordAnswer, answerStreak } from './storage.js';
import { t, tn, getLang } from './i18n.js';
import { streakBadgeHTML, celebrateBadge, flame as flameIcon } from './fx.js';

const LADDER_STEP = 0.9; // each correct ladder round is 10% faster
const MIN_INTERVAL = 0.03;

/* Display options for the flash screen (Advanced settings). */
export const FLASH_COLORS = {
  grid: { name: 'Grid', bg: null, ink: null, grid: true }, // graph paper, like the World Cup cards; follows light/dark
  auto: { name: 'Auto', bg: null, ink: null }, // follows the light/dark theme
  paper: { name: 'Paper', bg: '#FFFFFF', ink: '#111111' },
  warm: { name: 'Warm', bg: '#05070A', ink: '#FFF0C7' },
  white: { name: 'White', bg: '#05070A', ink: '#FFFFFF' },
  green: { name: 'Green', bg: '#020A05', ink: '#5CFF95' },
  amber: { name: 'Amber', bg: '#0B0703', ink: '#FFB547' },
  board: { name: 'Board', bg: '#0B1D45', ink: '#FFFFFF' },
};
export const FLASH_FONTS = {
  mono: { name: 'Mono', css: 'var(--f-num)' },
  sans: { name: 'Sans', css: 'var(--f-body)' },
  gothic: { name: 'Gothic', css: 'var(--f-display)' },
  serif: { name: 'Serif', css: '"Noto Serif", Georgia, serif' },
};
export const FLASH_SIZES = { s: { name: 'S', k: 0.6 }, m: { name: 'M', k: 0.8 }, l: { name: 'L', k: 1 }, xl: { name: 'XL', k: 1.2 } };

/** Colour scheme as CSS variables on a container (the stage or a preview screen). */
export function applyScheme(el, s) {
  const c = FLASH_COLORS[s.color] || FLASH_COLORS.auto;
  if (c.grid) { // graph paper in the theme's colours
    el.style.setProperty('--flash-bg', 'var(--paper-2)');
    el.style.setProperty('--flash-pattern', 'var(--grid-pattern)');
    el.style.removeProperty('--flash-ink');
    return;
  }
  el.style.removeProperty('--flash-pattern');
  if (!c.bg) { // Auto: let the theme's stage colours apply
    el.style.removeProperty('--flash-bg');
    el.style.removeProperty('--flash-ink');
    return;
  }
  el.style.setProperty('--flash-bg', c.bg);
  el.style.setProperty('--flash-ink', c.ink);
}

/* ---------- presenters ---------- */

/** Shows each number in the same spot, timed on requestAnimationFrame with cues on the audio clock. */
export function flashPresenter(s, opts = {}) {
  const box = opts.fit === 'container';
  return function present(screen, nums, interval, done) {
    const el = screen.querySelector('.flash-num');
    const chars = s.digits + (s.minus ? 1 : 0) + (s.digits > 4 ? Math.floor((s.digits - 1) / 3) * 0.3 : 0);
    const hMax = box ? (s.digits <= 2 ? 62 : 52) : (s.digits <= 2 ? 46 : 40);
    const k = (FLASH_SIZES[s.size] || FLASH_SIZES.l).k;
    const w = Math.min(150 * k, 158) / Math.max(chars, 2.2);
    el.style.fontSize = `min(${w.toFixed(1)}${box ? 'cqw' : 'vw'}, ${(hMax * k).toFixed(1)}${box ? 'cqh' : 'vh'})`;
    el.style.fontFamily = (FLASH_FONTS[s.font] || FLASH_FONTS.mono).css;
    el.innerHTML = '';
    el.style.opacity = '0';

    const slot = interval * 1000;
    const vis = slot * s.show / 100;
    const fadeIn = s.transition === 'inout';
    const fadeOut = s.transition !== 'cut';
    const fl = vis * s.fadeLen / 100;

    const lead = 0.08; // seconds before the first number, so audio and frames line up
    const bus = s.sound !== 'off' ? audio.bus() : null;
    if (bus) {
      const t0 = audio.clock() + lead - audio.latency();
      nums.forEach((_, i) => audio.play(s.sound, { at: t0 + i * interval, volume: s.volume / 100, out: bus }));
    }

    const start = performance.now() + lead * 1000;
    let shown = -1;
    let raf = 0;
    const frame = now => {
      const e = now - start;
      if (e < 0) { raf = requestAnimationFrame(frame); return; }
      const i = Math.floor(e / slot);
      if (i >= nums.length) {
        el.style.opacity = '0';
        el.innerHTML = '';
        done();
        return;
      }
      if (i !== shown) {
        shown = i;
        const n = nums[i];
        el.innerHTML = (n < 0n ? '<span class="sign">−</span>' : '') + digitsHTML(n);
        opts.onIndex?.(i);
      }
      const p = e - i * slot;
      let op = 0;
      if (p < vis) {
        op = 1;
        if (fadeIn && fl > 0 && p < fl) op = p / fl;
        if (fadeOut && fl > 0 && p > vis - fl) op = Math.min(op, (vis - p) / fl);
      }
      el.style.opacity = op.toFixed(3);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      bus?.stop();
      el.style.opacity = '0';
      el.innerHTML = '';
    };
  };
}

const MINUS_WORDS = { en: 'minus', ru: 'минус', uk: 'мінус', ja: 'マイナス', de: 'minus', fr: 'moins', es: 'menos', it: 'meno', pt: 'menos', tr: 'eksi', zh: '减', ko: '빼기', ms: 'tolak', id: 'kurang', hi: 'घटा', ar: 'ناقص', kk: 'минус', uz: 'minus', vi: 'trừ', nl: 'min', pl: 'minus' };

export const hasSpeech = () => 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;

export function speechVoices() {
  if (!hasSpeech()) return [];
  const pref = getLang();
  const rank = v => (v.lang.startsWith(pref) ? 0 : v.lang.startsWith('en') ? 1 : 2);
  return [...speechSynthesis.getVoices()].sort((a, b) => rank(a) - rank(b) || a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name));
}

function pickVoice(uri) {
  const voices = speechVoices();
  return voices.find(v => v.voiceURI === uri) || voices.find(v => v.lang.startsWith(getLang())) || null;
}

export function sayText(n, lang) {
  const word = MINUS_WORDS[(lang || 'en').slice(0, 2)] || 'minus';
  return n < 0n ? `${word} ${(-n).toString()}` : n.toString();
}

/** iOS only speaks after a speak() call made inside a tap; call this from the Start click. */
export function unlockSpeech() {
  if (!hasSpeech()) return;
  try {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    speechSynthesis.speak(u);
  } catch { /* ignore */ }
}

/** Reads each number aloud with the device's speech voice, with a pause between numbers. */
export function speechPresenter(s) {
  return function present(screen, nums, _interval, done) {
    const dots = screen.querySelector('.listen-dots');
    dots.hidden = false;
    dots.innerHTML = nums.map(() => '<i></i>').join('');
    const voice = pickVoice(s.voice);
    const lang = voice?.lang || getLang();
    let i = 0;
    let cancelled = false;
    let timer = 0;
    const keep = []; // Chrome drops callbacks for utterances that get garbage-collected
    const speakNext = () => {
      if (cancelled) return;
      if (i >= nums.length) {
        timer = setTimeout(() => { dots.hidden = true; done(); }, 300);
        return;
      }
      const dot = dots.children[i];
      dot?.classList.add('now');
      const u = new SpeechSynthesisUtterance(sayText(nums[i], lang));
      if (voice) u.voice = voice;
      u.lang = lang;
      u.rate = s.rate;
      keep.push(u);
      let finished = false;
      let fallback = 0;
      const fin = () => {
        if (finished || cancelled) return;
        finished = true;
        clearTimeout(fallback);
        dot?.classList.replace('now', 'on');
        i++;
        timer = setTimeout(speakNext, s.gap * 1000);
      };
      u.onend = fin;
      u.onerror = fin;
      fallback = setTimeout(fin, 2500 / s.rate + 1500);
      speechSynthesis.speak(u);
    };
    if (!hasSpeech()) {
      dots.innerHTML = `<p class="stage-note">${t('This browser cannot read numbers aloud. Try Chrome, Edge or Safari.')}</p>`;
      timer = setTimeout(done, 2500);
    } else {
      speechSynthesis.cancel();
      speakNext();
    }
    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (hasSpeech()) speechSynthesis.cancel();
      dots.hidden = true;
      keep.length = 0;
    };
  };
}

/* ---------- the run ---------- */

export function startAnzan(def, s, present, { onExit, timed }) {
  const mode = !timed && s.mode === 'ladder' ? 'practice' : s.mode;
  const isLadder = mode === 'ladder';
  const isSeries = mode === 'series';
  const goal = isSeries ? s.series : Infinity;
  const cueVolume = s.sound === 'off' ? 0 : (s.volume ?? 70) / 100;

  let interval = s.interval;
  let seq = null;
  let stop = null;
  let saved = false;
  let log = [];
  let view = '';
  let bestStreak = 0;
  let last = { done: false, note: '' };

  const stage = openStage({ dark: true, title: def.name, onQuit: quit });
  if (timed) applyScheme(stage.root, s);
  stage.body.innerHTML = `
    <div class="run">
      <div class="screen" id="screen">
        <div class="flash-num" aria-hidden="true"></div>
        <div class="countdown" hidden></div>
        <div class="listen-dots" hidden></div>
      </div>
      <form class="answer" id="answer" hidden autocomplete="off" novalidate>
        <label for="answer-input">${t('Total?')}</label>
        <div class="answer-row">
          <input id="answer-input" class="mono" type="text" inputmode="numeric" autocomplete="off" enterkeyhint="done" spellcheck="false">
          <button class="btn btn-accent" type="submit">${t('Check')}</button>
        </div>
        <p class="answer-msg" id="answer-msg" role="alert"></p>
      </form>
      <section class="verdict" id="verdict" hidden></section>
    </div>`;
  const $ = sel => stage.body.querySelector(sel);
  const screen = $('#screen');
  const form = $('#answer');
  const input = $('#answer-input');
  const msg = $('#answer-msg');
  const verdict = $('#verdict');

  function setStatus() {
    const ok = log.filter(r => r.ok).length;
    if (isSeries) stage.setStatus(t('Problem {i} of {n} · {k} right', { i: Math.min(log.length + 1, goal), n: goal, k: ok }));
    else if (isLadder) stage.setStatus(t('Round {i} · {s} per number', { i: log.length + 1, s: fmtSec(interval) }));
    else stage.setStatus(log.length ? t('{k} of {n} right', { k: ok, n: log.length }) : t('Practice'));
  }

  function show(which) {
    screen.hidden = which !== 'screen';
    form.hidden = which !== 'form';
    verdict.hidden = which !== 'verdict';
  }

  function play(nums, iv, then) {
    show('screen');
    stop = countdown(screen.querySelector('.countdown'), () => {
      stop = present(screen, nums, iv, () => { stop = null; then(); });
    }, { volume: cueVolume * 0.6 });
  }

  function next() {
    view = 'play';
    seq = makeSequence({ digits: s.digits, count: s.count, minus: s.minus });
    seq.interval = interval;
    setStatus();
    play(seq.nums, interval, ask);
  }

  function ask() {
    show('form');
    input.value = '';
    msg.textContent = '';
    input.focus();
  }

  form.addEventListener('submit', e => {
    e.preventDefault();
    const v = parseIntInput(input.value);
    if (v === null) {
      msg.textContent = t('Type the total as a whole number, for example 1234.');
      input.focus();
      return;
    }
    judge(v);
  });

  function judge(v) {
    const ok = v === seq.total;
    const before = answerStreak().count;
    const streak = recordAnswer(ok);
    const broken = ok ? 0 : before;
    bestStreak = Math.max(bestStreak, streak);
    log.push({ ok, total: seq.total, answer: v, interval: seq.interval, count: seq.nums.length, nums: seq.nums, streak, broken });
    if (cueVolume) audio.play(ok ? 'good' : 'bad', { volume: Math.min(0.6, cueVolume) });
    let done = false;
    let note = '';
    if (isSeries && log.length >= goal) done = true;
    if (isLadder) {
      if (ok) {
        interval = Math.max(MIN_INTERVAL, interval * LADDER_STEP);
        note = t('Next: {s} each (10% faster)', { s: fmtSec(interval) });
      } else done = true;
    }
    renderVerdict(log[log.length - 1], done, note, true);
  }

  function renderVerdict(r, done, note, fresh = false) {
    view = 'verdict';
    last = { done, note };
    const col = r.nums.map(n => `<li class="${n < 0n ? 'neg' : ''}"><span class="sg">${n < 0n ? '−' : ''}</span><span>${fmtBig(n < 0n ? -n : n)}</span></li>`).join('');
    const total = `<b class="mono">${fmtBig(r.total)}</b>`;
    verdict.innerHTML = `
      <div class="verdict-main">
        <div class="verdict-head ${r.ok ? 'is-ok' : 'is-bad'}">
          <span class="mark" aria-hidden="true">${r.ok ? '✓' : '✗'}</span>
          <div class="verdict-text">
            <p class="verdict-title">${r.ok ? t('Correct') : t('Not this time')}</p>
            <p class="verdict-sub">${r.ok ? t('The total is {x}.', { x: total }) : t('The total is {x}. You wrote {y}.', { x: total, y: `<span class="mono">${fmtBig(r.answer)}</span>` })}</p>
            <p class="verdict-meta mono">${timed ? t('{n} · {s} each', { n: tn(r.count, 'number'), s: fmtSec(r.interval) }) : tn(r.count, 'number')}</p>
            ${note ? `<p class="verdict-meta">${note}</p>` : ''}
          </div>
        </div>
        ${streakBadgeHTML(r.streak, r.broken)}
        <div class="verdict-actions">
          <button type="button" class="btn btn-ghost" data-act="replay">${timed ? t('Watch again') : t('Hear again')} <kbd>R</kbd></button>
          <button type="button" class="btn btn-accent" data-act="${done ? 'summary' : 'next'}">${done ? t('See results') : t('Next problem')} <kbd>Enter</kbd></button>
        </div>
      </div>
      <div class="seq-col mono ${r.ok ? 'is-ok' : 'is-bad'}" aria-label="${t('The numbers in this problem')}">
        <ol>${col}</ol>
        <p class="seq-total"><span class="sg">=</span><span>${fmtBig(r.total)}</span></p>
        ${r.ok ? '' : `<p class="seq-yours"><span class="sg">${t('you')}</span><span>${fmtBig(r.answer)}</span></p>`}
      </div>`;
    verdict.classList.add('has-col');
    show('verdict');
    setStatus();
    if (fresh) celebrateBadge(verdict.querySelector('.streak-badge'), r.streak, cueVolume * 0.6);
    verdict.querySelector('[data-act="replay"]').addEventListener('click', replay);
    const go = verdict.querySelector('.btn-accent');
    go.addEventListener('click', () => (done ? summary() : next()));
    go.focus();
  }

  function replay() {
    const r = log[log.length - 1];
    const { done, note } = last;
    view = 'replay';
    play(r.nums, r.interval, () => renderVerdict(r, done, note));
  }

  stage.on(document, 'keydown', e => {
    if (view !== 'verdict' || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'r' || e.key === 'R' || e.key === 'к' || e.key === 'К') { e.preventDefault(); replay(); }
  });

  function save() {
    if (saved || !log.length) return;
    saved = true;
    const oks = log.filter(r => r.ok);
    addSession(def.id, {
      t: Date.now(),
      mode,
      d: s.digits,
      n: s.count,
      minus: s.minus,
      iv: s.interval,
      correct: oks.length,
      attempted: log.length,
      bestIv: timed && oks.length ? Math.min(...oks.map(r => r.interval)) : null,
    });
  }

  function summary() {
    view = 'summary';
    verdict.classList.remove('has-col');
    save();
    const oks = log.filter(r => r.ok);
    let head;
    if (isLadder) {
      const best = oks.length ? Math.min(...oks.map(r => r.interval)) : null;
      head = best
        ? `<p class="summary-big mono">${fmtSec(best)}</p>
           <p class="summary-line">${t('Fastest correct speed · {d}d × {n}', { d: s.digits, n: s.count })}</p>`
        : `<p class="summary-big">✗</p><p class="summary-line">${t('No correct run. Try a slower start.')}</p>`;
    } else {
      head = `<p class="summary-big mono">${oks.length}/${log.length}</p>
        <p class="summary-line">${t('right')}${timed ? ` · ${t('{n}d', { n: s.digits })} × ${s.count} · ${fmtSec(s.interval)}` : ''}</p>`;
    }
    if (bestStreak >= 1) head += `<p class="streak-badge is-static">${flameIcon()}<span>${t('best streak')}</span><b class="mono">${bestStreak}</b></p>`;
    verdict.innerHTML = `
      <div class="score-head">${head}</div>
      <div class="table-wrap">
        <table class="results">
          <thead><tr><th scope="col">#</th>${timed ? `<th scope="col">${t('Speed')}</th>` : ''}<th scope="col">${t('Total')}</th><th scope="col">${t('Your answer')}</th><th scope="col"><span class="sr-only">${t('Result')}</span></th></tr></thead>
          <tbody>${log.map((r, i) => `<tr class="${r.ok ? 'is-ok' : 'is-bad'}"><td>${i + 1}</td>${timed ? `<td>${fmtSec(r.interval)}</td>` : ''}<td>${fmtBig(r.total)}</td><td>${esc(fmtBig(r.answer))}</td><td>${r.ok ? '✓' : '✗'}</td></tr>`).join('')}</tbody>
        </table>
      </div>
      <div class="verdict-actions">
        <button type="button" class="btn btn-ghost" data-act="settings">${t('Change settings')}</button>
        <button type="button" class="btn btn-accent" data-act="again">${t('Play again')} <kbd>Enter</kbd></button>
      </div>`;
    show('verdict');
    stage.setStatus(isLadder ? t('Ladder finished') : t('Series finished'));
    verdict.querySelector('[data-act="settings"]').addEventListener('click', () => { stage.close(); onExit(); });
    const again = verdict.querySelector('[data-act="again"]');
    again.addEventListener('click', () => {
      log = [];
      saved = false;
      bestStreak = 0;
      interval = s.interval;
      next();
    });
    again.focus();
  }

  function quit() {
    stop?.();
    stop = null;
    save();
    stage.close();
    onExit();
  }

  next();
}
