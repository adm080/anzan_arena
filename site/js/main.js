// App shell: top bar (streak, language, theme, sound), home, event pages with a live preview
// and the controls beside it, Advanced settings, results chart.
import { GROUPS, DISCIPLINES, byId, SAMPLE } from './disciplines.js';
import { worldCup, stationsHTML, ROUNDS } from './worldcup.js';
import { tugScene } from './tug.js';
import * as store from './storage.js';
import * as audio from './audio.js';
import { flashPresenter, speechPresenter, speechVoices, hasSpeech, sayText, unlockSpeech, FLASH_COLORS, FLASH_FONTS, FLASH_SIZES, applyScheme } from './anzan.js';
import { clamp, esc, when, fmtSec, fmtBig, makeSequence, randomDate } from './util.js';
import { icon } from './icons.js';
import { flame, burst, roll, replay, isMilestone } from './fx.js';
import { t, LANGS, getLang, setLang, locale, addressPrefix } from './i18n.js';
import { langOfPath, stripLang } from './languages.js';
import { LINKS, SITE_URL, pageById, pageBySlug, titleOf } from './pages.js';

const SITE = 'Anzan Arena';
const app = document.getElementById('app');
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
let cleanupView = null;

const html = str => {
  const tpl = document.createElement('template');
  tpl.innerHTML = str.trim();
  return tpl.content.firstElementChild;
};
const isPlaying = () => document.documentElement.classList.contains('is-playing');

/* ---------- top bar ---------- */

document.querySelector('.brand').setAttribute('aria-label', `${SITE} · ${t('All events')}`);

// sound
const soundBtn = document.getElementById('sound-toggle');
function syncSound() {
  const on = !audio.isMuted();
  soundBtn.setAttribute('aria-pressed', String(on));
  soundBtn.setAttribute('aria-label', on ? t('Sound on') : t('Sound off'));
  soundBtn.title = soundBtn.getAttribute('aria-label');
  soundBtn.innerHTML = icon(on ? 'sound' : 'soundOff');
}
audio.setMuted(store.getPref('muted', false));
syncSound();
soundBtn.addEventListener('click', () => {
  audio.setMuted(!audio.isMuted());
  store.setPref('muted', audio.isMuted());
  if (!audio.isMuted()) { audio.unlock(); audio.play('wood', { volume: 0.6 }); }
  syncSound();
});

// light / dark
const themeBtn = document.getElementById('theme-toggle');
const root = document.documentElement;
// Light on a first visit (the owner's choice); the moon/sun button switches and is remembered.
root.dataset.theme = store.getPref('theme', 'light') === 'dark' ? 'dark' : 'light';
const effectiveTheme = () => root.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
function syncTheme() {
  const dark = effectiveTheme() === 'dark';
  themeBtn.innerHTML = icon(dark ? 'sun' : 'moon');
  themeBtn.setAttribute('aria-label', dark ? t('Switch to light mode') : t('Switch to dark mode'));
  themeBtn.title = themeBtn.getAttribute('aria-label');
}
syncTheme();
themeBtn.addEventListener('click', () => {
  const next = effectiveTheme() === 'dark' ? 'light' : 'dark';
  root.dataset.theme = next;
  store.setPref('theme', next);
  syncTheme();
});
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', syncTheme);

// language
const langSel = document.getElementById('lang');
langSel.innerHTML = Object.entries(LANGS).map(([k, v]) => `<option value="${k}"${k === getLang() ? ' selected' : ''}>${v.short} · ${v.name}</option>`).join('');
langSel.setAttribute('aria-label', t('Language'));
document.getElementById('lang-icon').innerHTML = icon('globe');
document.getElementById('lang-short').textContent = LANGS[getLang()].short;
langSel.addEventListener('change', () => setLang(langSel.value));

// answer streak: right answers in a row, across every event
const streakEl = document.getElementById('streak');
const streakNum = streakEl.querySelector('.streak-num');
const streakSr = streakEl.querySelector('.sr-only');
streakEl.querySelector('.streak-flame').innerHTML = flame();
function syncStreak(count = store.answerStreak().count) {
  const { best } = store.answerStreak();
  streakEl.classList.toggle('is-cold', count === 0);
  streakEl.title = t('{n} right in a row · best {b}', { n: count, b: best });
  streakSr.textContent = t('Streak: {n}', { n: count });
}
streakNum.textContent = store.answerStreak().count;
syncStreak();
window.addEventListener('anzan:streak', e => {
  const { from, to } = e.detail;
  roll(streakNum, from, to);
  if (to > from) {
    replay(streakEl, 'is-up');
    if (isMilestone(to)) burst(streakEl.querySelector('.streak-flame'), { count: 12, spread: 34 });
  } else if (from > 0) {
    replay(streakEl, 'is-shake');
  }
  syncStreak(to);
});

/* ---------- addresses and routing ---------- */
// The live site gives every page a real address (/flash-anzan), served from its own HTML file
// (tools/build-pages.mjs) so search engines can find each page. The artifact preview has no such
// files, so tools/make-artifact.mjs sets window.HASH_ROUTES and pages use #flash-anzan instead.
// Every language but English has its own addresses: /es/flash-anzan, /es/ for the home page.
const HASH = !!window.HASH_ROUTES;
const PREFIX = addressPrefix();
const href = page => (HASH ? `#${page.slug}` : `${PREFIX}/${page.slug}`);
const HOME = pageById('home');

/** The page part of an address: '/es/flash-anzan' -> 'flash-anzan', '/' -> ''. */
const slugOf = pathname => decodeURIComponent(stripLang(pathname)).replace(/^\/+|\/+$/g, '').replace(/\.html$/, '').replace(/^index$/, '');

function currentSlug() {
  if (HASH) return decodeURIComponent(location.hash.slice(1));
  return slugOf(location.pathname);
}

// An English address shown in another language (the visitor's saved choice or device language,
// see i18n.js) moves to that language's own address: /flash-anzan -> /es/flash-anzan.
if (!HASH && (langOfPath(location.pathname) || 'en') !== getLang() && pageBySlug(currentSlug())) {
  history.replaceState(null, '', `${href(pageBySlug(currentSlug()))}${location.search}${location.hash}`);
}

// Links from before v8 used #ids (anzanarena.com/#interview-sprint): move them to the new address.
if (!HASH && location.hash.length > 1) {
  const old = decodeURIComponent(location.hash.slice(1));
  const p = pageById(old) || pageBySlug(old);
  if (p) history.replaceState(null, '', href(p));
}

const metaDesc = document.querySelector('meta[name="description"]');
const canonical = document.querySelector('link[rel="canonical"]');
const alternates = [...document.querySelectorAll('link[rel="alternate"][hreflang]')];

function route() {
  cleanupView?.();
  cleanupView = null;
  const page = pageBySlug(currentSlug());
  const d = page && (page.id === worldCup.id ? worldCup : byId(page.id));
  if (d) renderEvent(d);
  else if (page?.kind === 'text') renderText(page);
  else if (page) renderHome();
  else renderMissing();
  if (page && page.kind !== 'text') app.insertAdjacentHTML('beforeend', `<section class="about wrap">${sectionsHTML(page.sections)}</section>`);
  document.title = page ? titleOf(page, t) : `${t('Page not found')} · ${SITE}`;
  if (page) {
    metaDesc?.setAttribute('content', t(page.description));
    if (!HASH) {
      canonical?.setAttribute('href', `${SITE_URL}${PREFIX}/${page.slug}`);
      // The same page in every language (written by tools/build-pages.mjs; kept right after moving).
      for (const a of alternates) a.setAttribute('href', a.getAttribute('href').replace(/[^/]*$/, page.slug));
    }
  }
  window.scrollTo(0, 0);
}

if (HASH) window.addEventListener('hashchange', route);
else {
  // Moving between pages of the site needs no reload: swap the address and draw the new page.
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href]');
    if (!a || a.target || a.hasAttribute('download')) return;
    const url = new URL(a.href, location.href);
    // Only pages in the same language swap in place; another language loads its own page.
    if (url.origin !== location.origin || langOfPath(url.pathname) !== langOfPath(location.pathname) || !pageBySlug(slugOf(url.pathname))) return;
    e.preventDefault();
    if (url.pathname !== location.pathname) history.pushState(null, '', url.pathname);
    route();
  });
  window.addEventListener('popstate', route);
}

/* ---------- text: page sections, About, Privacy, not found, footer ---------- */

const LINK_HTML = Object.fromEntries(Object.entries(LINKS).map(([k, l]) => [k, `<a href="${l.href}">${esc(t(l.label))}</a>`]));

function sectionsHTML(sections) {
  return sections.map(s => `${s.h ? `<h2>${t(s.h)}</h2>` : ''}${s.p.map(p => `<p>${t(p, LINK_HTML)}</p>`).join('')}`).join('');
}

function renderText(page) {
  app.innerHTML = `
    <article class="prose wrap">
      <a class="back" href="${href(HOME)}">${icon('back')}<span>${t('All events')}</span></a>
      <h1>${t(page.title)}</h1>
      ${page.updated ? `<p class="prose-date">${t(page.updated)}</p>` : ''}
      ${sectionsHTML(page.sections)}
    </article>`;
}

function renderMissing() {
  app.innerHTML = `
    <article class="prose wrap">
      <h1>${t('Page not found')}</h1>
      <p>${t('This page does not exist. It may have moved.')}</p>
      <p><a class="btn btn-accent" href="${href(HOME)}">${icon('back')}<span>${t('All events')}</span></a></p>
    </article>`;
}

document.querySelector('.brand').setAttribute('href', href(HOME));
document.getElementById('site-foot').innerHTML = `
  <div class="wrap">
    <p>${t('Formats from the official rules of the Mental Calculation World Cup, the Japan Flash Anzan Association, UCMAS and Memoriad. Practice only: results are not official records.')}</p>
    <p class="foot-links"><a href="${href(pageById('about'))}">${t('About')}</a><a href="${href(pageById('privacy'))}">${t('Privacy')}</a><a href="${LINKS.email.href}">${t('Contact')}</a><span>© 2026 ${SITE}</span></p>
  </div>`;

/* ---------- home ---------- */

function renderHome() {
  app.innerHTML = `
    <section class="hero wrap">
      <div class="hero-copy">
        <h1>${t('Mental arithmetic, contest style')}</h1>
        <ul class="hero-tags">
          <li>${icon('bolt')} ${t('Flash anzan')}</li>
          <li>${icon('trophy')} ${t('World Cup events')}</li>
          <li>${icon('stopwatch')} ${t('Interview drills')}</li>
        </ul>
        <a class="btn btn-accent btn-big" href="${href(pageById('flash-anzan'))}">${icon('play')} ${t('Start flash anzan')}</a>
      </div>
      <div class="hero-stage" aria-hidden="true">
        <div class="hero-screen${flashColor() === 'grid' ? ' is-grid' : ''}"><span class="hero-num mono" id="demo-num">47</span><span class="pick-pulse" id="demo-pulse"></span></div>
        <div class="dots hero-dots" id="demo-dots">${'<i></i>'.repeat(30)}</div>
      </div>
    </section>
    ${GROUPS.map(groupHTML).join('')}`;
  cleanupView = startDemo();
}

/** The flash colour the visitor uses (Grid is the default in this test version). */
function flashColor() {
  const f = byId('flash-anzan');
  const s = store.loadSettings(f.id, f.defaults);
  return !store.getPref('v6-grid-test', false) && (s.color === 'auto' || s.color === 'warm') ? 'grid' : s.color;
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
    <a class="wc-banner" href="${href(pageById(worldCup.id))}">
      <span class="wc-banner-text">
        <span class="wc-banner-icon">${icon('trophy')}</span>
        <span class="wc-banner-name">${worldCup.name}</span>
        <span class="wc-banner-tag">${worldCup.tagline}</span>
        ${b ? `<span class="th-best is-inline">${icon('star')}${esc(b.value)} ${t('pts')}</span>` : ''}
      </span>
      ${stationsHTML({ gold: true })}
    </a>`;
}

function cardHTML(d) {
  const s = store.loadSettings(d.id, d.defaults);
  const b = d.best(store.sessions(d.id), s);
  return `
    <a class="card" href="${href(pageById(d.id))}">
      <span class="thumb">${d.thumbFor ? d.thumbFor({ ...s, color: d.id === 'flash-anzan' ? flashColor() : s.color }) : d.thumb}${b ? `<span class="th-best">${icon('star')}${esc(b.value)}</span>` : ''}</span>
      <span class="card-text"><span class="card-name">${d.name}</span><span class="card-tag mono">${d.tag}</span>${d.rules ? `<span class="card-chips">${d.rules.map(([ic, txt]) => `<span>${icon(ic)}${txt}</span>`).join('')}</span>` : ''}</span>
    </a>`;
}

/** Hero screen: numbers fade in and out, a dot lights per number, a ring pulses for the sound. */
function startDemo() {
  const num = document.getElementById('demo-num');
  const pulse = document.getElementById('demo-pulse');
  const dots = [...document.querySelectorAll('#demo-dots i')];
  dots[0]?.classList.add('on');
  if (REDUCE) return null;
  let k = 1;
  let swap = 0;
  const iv = setInterval(() => {
    if (document.hidden) return;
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
  if (d.steps) return `<ol class="steps">${d.steps.map(([ic, txt]) => `<li>${icon(ic)}<span>${txt}</span></li>`).join('')}</ol>`;
  return `<ul class="rules">${d.rules.map(([ic, txt, tone]) => `<li class="${tone ? `is-${tone}` : ''}">${icon(ic)}<span class="mono">${txt}</span></li>`).join('')}</ul>`;
}

function renderEvent(d) {
  const s = store.loadSettings(d.id, d.defaults);
  // Wood became the default sound in v4; switch existing flash settings once.
  if (d.id === 'flash-anzan' && !store.getPref('v4-wood', false)) { s.sound = 'wood'; store.setPref('v4-wood', true); }
  // Auto colour (follows light/dark) became the default in v5; move the old default over once.
  if (d.id === 'flash-anzan' && !store.getPref('v5-auto-color', false)) { if (s.color === 'warm') s.color = 'auto'; store.setPref('v5-auto-color', true); }
  // v7: the owner's chosen Flash Anzan defaults (1 digit, 10 numbers, 0.8 s, series of 5), applied once.
  if (d.id === 'flash-anzan' && !store.getPref('v7-flash-defaults', false)) {
    Object.assign(s, { digits: 1, count: 10, interval: 0.8, mode: 'series', series: 5 });
    store.setPref('v7-flash-defaults', true);
  }
  // v6 test: the grid look becomes the default once (switch back in Advanced settings → Colour).
  if (d.id === 'flash-anzan' && !store.getPref('v6-grid-test', false)) { if (s.color === 'auto' || s.color === 'warm') s.color = 'grid'; store.setPref('v6-grid-test', true); }
  const mainFields = d.fields.filter(f => !f.advanced);
  const advFields = d.fields.filter(f => f.advanced);
  const hasAdv = advFields.length || d.presets?.length;
  app.innerHTML = `
    <div class="ev wrap">
      <a class="back" href="${href(HOME)}">${icon('back')}<span>${t('All events')}</span></a>
      <header class="ev-head">
        <div class="ev-title">
          ${d.badge ? `<p class="badge">${icon('trophy')}${d.badge}</p>` : ''}
          <h1>${d.name}${d.native && d.native !== d.name ? ` <span class="native" lang="ja">${d.native}</span>` : ''}</h1>
          <p class="tagline">${d.tagline}</p>
        </div>
        ${chipsHTML(d)}
      </header>
      <div class="ev-top">
        <div class="pv" id="pv"></div>
        <div class="ev-side">
          <form class="ctl-main" id="settings" novalidate></form>
          <div class="launch">
            <p class="summary mono" id="summary"></p>
            <button class="btn btn-accent btn-big" type="button" id="start">${icon('play')}<span>${t('Start')}</span></button>
          </div>
        </div>
      </div>
      ${hasAdv ? `<details class="advanced" id="advanced"${store.getPref('advanced', false) ? ' open' : ''}>
        <summary>${icon('sliders')}<span>${t('Advanced settings')}</span></summary>
        <div class="ctl-grid" id="adv"></div>
      </details>` : ''}
      <section class="stats" id="stats" aria-labelledby="stats-title"></section>
    </div>`;

  const form = app.querySelector('#settings');
  const adv = app.querySelector('#adv');
  const summaryEl = app.querySelector('#summary');
  const statsEl = app.querySelector('#stats');
  const preview = mountPreview(d, s, app.querySelector('#pv'));

  const ctls = [];
  const refresh = () => {
    store.saveSettings(d.id, s);
    summaryEl.textContent = d.summary(s);
    ctls.forEach(c => { c.hidden = c._field?.showIf ? !c._field.showIf(s) : false; c._sync?.(); });
    preview.update();
    renderStats(d, s, statsEl);
  };
  const make = f => {
    const el = CTL[f.type](f, s, refresh, d);
    el._field = f;
    el.classList.add('ctl', `ctl-${f.type}`);
    ctls.push(el);
    return el;
  };
  mainFields.forEach(f => form.append(make(f)));
  if (adv) {
    if (d.presets?.length) adv.append(make({ type: 'presets', label: d.presetsTitle || t('Presets'), icon: d.presetsTitle ? 'trophy' : 'star' }));
    advFields.forEach(f => adv.append(make(f)));
    app.querySelector('#advanced').addEventListener('toggle', e => store.setPref('advanced', e.target.open));
  }
  refresh();

  const view = new AbortController();
  const startButton = app.querySelector('#start');
  const launch = () => {
    if (isPlaying()) return;
    audio.unlock();
    d.prepare?.();
    preview.pause();
    d.start(s, { signal: view.signal, onExit: () => {
      renderStats(d, s, statsEl);
      preview.resume();
      startButton.focus({ preventScroll: true });
    } });
  };
  startButton.addEventListener('click', launch);
  form.addEventListener('submit', e => { e.preventDefault(); launch(); });
  const onKey = e => {
    if (e.key !== 'Enter' || isPlaying() || e.defaultPrevented) return;
    if (e.target.closest?.('button, a, select, textarea, input, summary')) return;
    e.preventDefault();
    launch();
  };
  document.addEventListener('keydown', onKey);
  cleanupView = () => { view.abort(); document.removeEventListener('keydown', onKey); preview.destroy(); };
}

/* ---------- live previews ---------- */

function mountPreview(d, s, el) {
  const timers = new Set();
  const later = (fn, ms) => { const tm = setTimeout(() => { timers.delete(tm); fn(); }, ms); timers.add(tm); };
  const clearTimers = () => { timers.forEach(clearTimeout); timers.clear(); };
  let alive = true;
  let paused = false; // a run is on screen
  let offscreen = false; // scrolled out of view: no need to animate
  let halt = () => {};
  let start = () => {};
  let deb = 0;
  const canRun = () => alive && !paused && !offscreen;
  const restart = () => { halt(); if (canRun()) start(); };
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(([en]) => {
    const was = offscreen;
    offscreen = !en.isIntersecting;
    if (was && !offscreen) restart();
    if (!was && offscreen) halt();
  }) : null;
  io?.observe(el);
  const api = {
    update() { clearTimeout(deb); deb = setTimeout(restart, 160); },
    pause() { paused = true; halt(); },
    resume() { paused = false; restart(); },
    destroy() { alive = false; clearTimeout(deb); halt(); io?.disconnect(); },
  };

  const strip = (a, b) => `<div class="pv-strip">${a}<span class="pv-time mono" id="pv-time">${b || ''}</span></div>`;
  const clockStrip = () => strip(`<span class="pv-clock mono">${icon('clock')}<span id="pv-c1"></span></span>`, '');
  const setClock = () => {
    const [a, b] = d.clock ? d.clock(s) : [d.summary(s), ''];
    el.querySelector('#pv-c1').textContent = a;
    el.querySelector('#pv-time').textContent = b;
  };
  /** Dots for the numbers in a run: rebuilt only when the count changes, otherwise just reset. */
  const dotsFor = (box, n) => {
    if (box.childElementCount !== n) box.innerHTML = '<i></i>'.repeat(n);
    else box.querySelectorAll('.on').forEach(x => x.classList.remove('on'));
    return box.children;
  };

  if (d.preview === 'flash') {
    el.innerHTML = `
      <div class="pv-screen" id="pv-screen">
        <div class="flash-num" aria-hidden="true"></div>
        <button type="button" class="pv-sound" id="pv-sound" aria-pressed="false" aria-label="${t('Sound in preview')}">${icon('soundOff')}</button>
      </div>
      ${strip('<div class="dots" id="pv-dots"></div>')}`;
    const screen = el.querySelector('#pv-screen');
    const dotsEl = el.querySelector('#pv-dots');
    const num = screen.querySelector('.flash-num');
    const soundToggle = el.querySelector('#pv-sound');
    let sound = false;
    let stopFlash = null;
    start = () => {
      el.querySelector('#pv-time').textContent = t('{s} each', { s: fmtSec(s.interval) });
      applyScheme(screen, s);
      const dots = dotsFor(dotsEl, s.count);
      const seq = makeSequence({ digits: s.digits, count: s.count, minus: s.minus });
      if (REDUCE) {
        num.innerHTML = fmtBig(seq.nums[0]);
        num.style.opacity = '1';
        num.style.fontFamily = (FLASH_FONTS[s.font] || FLASH_FONTS.mono).css;
        num.style.fontSize = `min(${(150 / Math.max(s.digits, 2.2)).toFixed(1)}cqw, 52cqh)`;
        return;
      }
      stopFlash = flashPresenter({ ...s, sound: sound ? s.sound : 'off' }, { fit: 'container', onIndex: i => dots[i]?.classList.add('on') })(
        screen, seq.nums, s.interval, () => { stopFlash = null; if (canRun()) later(start, 900); });
    };
    halt = () => { stopFlash?.(); stopFlash = null; clearTimers(); };
    soundToggle.addEventListener('click', () => {
      audio.unlock();
      sound = !sound;
      soundToggle.setAttribute('aria-pressed', String(sound));
      soundToggle.innerHTML = icon(sound ? 'sound' : 'soundOff');
      restart();
    });
  }

  if (d.preview === 'listen') {
    el.innerHTML = `
      <div class="pv-screen pv-listen" id="pv-screen">
        <div class="wave" aria-hidden="true">${'<i></i>'.repeat(9)}</div>
        <div class="listen-dots" hidden></div>
        <p class="pv-answer mono" id="pv-answer" hidden></p>
        <button type="button" class="btn btn-accent pv-play" id="pv-play">${icon('play')}<span>${t('Hear a sample')}</span></button>
      </div>
      ${strip('<div class="dots" id="pv-dots"></div>')}`;
    const screen = el.querySelector('#pv-screen');
    const ans = el.querySelector('#pv-answer');
    let stop = null;
    start = () => {
      dotsFor(el.querySelector('#pv-dots'), s.count);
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
        <button type="button" class="pv-refresh" id="pv-refresh" aria-label="${t('Show another example')}">${icon('refresh')}</button>
      </div>
      ${clockStrip()}`;
    start = () => { el.querySelector('#pv-task').innerHTML = d.sample(s); setClock(); };
    el.querySelector('#pv-refresh').addEventListener('click', () => start());
  }

  if (d.preview === 'calendar') {
    el.innerHTML = `
      <div class="pv-paper pv-cal">
        <p class="date mono" id="pv-date"></p>
        <div class="pv-week">${[1, 2, 3, 4, 5, 6, 0].map((wd, i) => `<span class="pv-day" data-wd="${wd}"><b class="mono">${i + 1}</b>${dayShort(wd)}</span>`).join('')}</div>
      </div>
      ${clockStrip()}`;
    const dateEl = el.querySelector('#pv-date');
    const cycle = () => {
      const dt = randomDate(Math.min(s.from, s.to), Math.max(s.from, s.to));
      dateEl.textContent = d.dateText(s, dt);
      el.querySelectorAll('.pv-day').forEach(x => x.classList.remove('on'));
      const show = () => el.querySelector(`.pv-day[data-wd="${dt.wd}"]`).classList.add('on');
      if (REDUCE) { show(); return; }
      later(show, 1100);
      later(cycle, 2600);
    };
    start = () => {
      const sec = Number(s.seconds);
      el.querySelector('#pv-c1').textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
      el.querySelector('#pv-time').textContent = `${Math.min(s.from, s.to)}–${Math.max(s.from, s.to)}`;
      cycle();
    };
    halt = clearTimers;
  }

  if (d.preview === 'sprint') {
    el.innerHTML = `
      <div class="pv-paper pv-sprint">
        <div class="pv-sprint-top mono"><span>${t('Seconds left')}: <b id="pv-left"></b></span><span>${t('Score')}: <b id="pv-score">0</b></span></div>
        <p class="sprint-line"><span class="expr mono" id="pv-q"></span><span class="sprint-eq mono">=</span><span class="pv-input mono" id="pv-a"></span></p>
      </div>`;
    const qEl = el.querySelector('#pv-q');
    const aEl = el.querySelector('#pv-a');
    let score = 0;
    const cycle = () => {
      const q = d.question(s);
      qEl.textContent = `${q.a} ${q.sym} ${q.b}`;
      aEl.textContent = REDUCE ? String(q.ans) : '';
      if (REDUCE) return;
      later(() => { aEl.textContent = String(q.ans); el.querySelector('#pv-score').textContent = ++score; }, 800);
      later(cycle, 1500);
    };
    start = () => {
      score = 0;
      el.querySelector('#pv-left').textContent = s.seconds;
      el.querySelector('#pv-score').textContent = 0;
      cycle();
    };
    halt = clearTimers;
  }

  if (d.preview === 'tug') {
    // A pretend game: a problem, one player answers first, the rope moves; a win, then a new game.
    el.innerHTML = `
      <div class="pv-paper pv-tug">
        <p class="pv-tug-row"><span class="pv-tug-box p1" id="pv-tug-0"></span><span class="pv-tug-q mono" id="pv-tug-q"></span><span class="pv-tug-box p2" id="pv-tug-1"></span></p>
        <div class="pv-tug-scene" id="pv-tug-scene"></div>
      </div>
      <div class="pv-strip pv-tug-keys"><span class="p1">${icon('stick')}${t('Number row')}</span><span class="p2">${t('Number pad')}${icon('stick')}</span></div>`;
    const qEl = el.querySelector('#pv-tug-q');
    const boxes = [0, 1].map(i => el.querySelector(`#pv-tug-${i}`));
    let steps = Number(s.steps);
    const scene = tugScene(el.querySelector('#pv-tug-scene'), { steps });
    let lead = 0;
    let over = false;
    let fav = Math.random() < 0.5 ? 0 : 1; // the demo favours one side, so a game ends in good time
    const fresh = () => { lead = 0; over = false; fav = 1 - fav; scene.reset(steps); scene.play(); };
    const cycle = () => {
      const q = d.question(s);
      qEl.textContent = `${q.a} ${q.sym} ${q.b}`;
      boxes.forEach(b => { b.textContent = ''; b.classList.remove('is-ok'); });
      if (REDUCE) return;
      later(() => {
        const p = Math.random() < 0.7 ? fav : 1 - fav;
        boxes[p].textContent = q.ans;
        boxes[p].classList.add('is-ok');
        lead += p ? -1 : 1;
        if (Math.abs(lead) < steps) {
          scene.pull(p, lead);
          later(cycle, 1100);
          return;
        }
        over = true;
        scene.win(p);
        later(() => { fresh(); cycle(); }, 4200);
      }, 900 + Math.random() * 800);
    };
    start = () => {
      if (Number(s.steps) !== steps) { steps = Number(s.steps); fresh(); }
      else if (over) fresh();
      scene.play();
      cycle();
    };
    halt = () => { clearTimers(); scene.pause(); };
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
      const mins = ROUNDS.reduce((a, r) => a + (s.length === 'short' ? r.short : r.full), 0);
      el.querySelector('#pv-c1').textContent = `${mins}:00`;
      el.querySelector('#pv-time').textContent = t('max 400 points');
      k = 0;
      cycle();
    };
    halt = clearTimers;
  }

  return api;
}

const dayShort = wd => new Intl.DateTimeFormat(locale(), { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2023, 0, 1 + wd)));

/* ---------- controls ---------- */

const label = (f, forId) => `<p class="ctl-label">${icon(f.icon || 'sliders')}${forId ? `<label for="${forId}">${f.label}</label>` : `<span>${f.label}</span>`}</p>`;
const groupLabel = (f, id) => `<p class="ctl-label" id="${id}">${icon(f.icon || 'sliders')}<span>${f.label}</span></p>`;
const pressAll = (rootEl, sel, test) => rootEl.querySelectorAll(sel).forEach(b => b.setAttribute('aria-pressed', String(test(b.dataset.v))));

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
  /** A number: − value + , optional unit, optional slider underneath (linear or log). */
  num(f, s, changed, d) {
    const id = `c-${d.id}-${f.key}`;
    const dec = f.decimals || 0;
    const step = f.step || 1;
    const smin = f.sliderMin ?? f.min;
    const smax = f.sliderMax ?? f.max;
    const el = html(`<div>
      <p class="ctl-label">${icon(f.icon || 'hash')}<label for="${id}">${f.label}</label>${f.example ? '<span class="ctl-example mono"></span>' : ''}</p>
      <div class="num-row">
        <div class="stepper">
          <button type="button" class="step" data-d="-1" aria-label="${t('Less')}">−</button>
          <input id="${id}" class="mono" type="number" inputmode="${dec ? 'decimal' : 'numeric'}" min="${dec ? 0 : f.min}" max="${f.max}" step="${step}">
          <button type="button" class="step" data-d="1" aria-label="${t('More')}">+</button>
        </div>
        ${f.unit ? `<span class="num-unit">${f.unit}</span>` : ''}
      </div>
      ${f.slider ? `<input type="range" class="num-slider" min="0" max="1000" step="1" aria-label="${f.label}">
      <div class="range-ends"><span>${f.ends?.[0] ?? smin}</span><span>${f.ends?.[1] ?? smax}</span></div>` : ''}
    </div>`);
    const input = el.querySelector(`#${id}`);
    const slider = el.querySelector('.num-slider');
    const fix = v => (dec ? Number(v.toFixed(dec)) : Math.round(v));
    const toX = v => (f.slider === 'log'
      ? Math.round((1000 * Math.log(v / smin)) / Math.log(smax / smin))
      : Math.round((1000 * (v - smin)) / (smax - smin)));
    const fromX = x => {
      const v = f.slider === 'log' ? smin * (smax / smin) ** (x / 1000) : smin + ((smax - smin) * x) / 1000;
      if (f.grid) return v >= 0.1 ? Math.round(v * 100) / 100 : Math.round(v * 200) / 200;
      return Math.round(v / step) * step;
    };
    const set = v => { s[f.key] = clamp(fix(v), f.min, f.max); changed(); };
    el.querySelectorAll('.step').forEach(b => b.addEventListener('click', () => {
      const dir = Number(b.dataset.d);
      if (f.grid) { // snap to the 0.1 s grid: 0.107 -> 0.2 up, 0.1 down
        const g = s[f.key] / step;
        set((dir > 0 ? Math.floor(g + 1e-6) + 1 : Math.ceil(g - 1e-6) - 1) * step);
      } else set(s[f.key] + dir * step);
    }));
    slider?.addEventListener('input', () => set(fromX(Number(slider.value))));
    input.addEventListener('input', () => {
      const v = Number(input.value);
      if (input.value !== '' && Number.isFinite(v) && v >= f.min && v <= f.max) { s[f.key] = fix(v); changed(); }
    });
    input.addEventListener('change', () => set(Number(input.value) || f.min));
    el._sync = () => {
      if (document.activeElement !== input) input.value = String(fix(s[f.key]));
      if (slider) slider.value = toX(clamp(s[f.key], smin, smax));
      if (f.example) el.querySelector('.ctl-example').textContent = t('e.g. {x}', { x: f.example(s[f.key]) });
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

  mode(f, s, changed, d) {
    const lid = `l-${d.id}-mode`;
    const info = { practice: ['infinity', t('Practice'), t('endless')], series: ['list', t('Series'), ''], ladder: ['stairs', t('Speed ladder'), t('+10% each')] };
    const el = html(`<div role="group" aria-labelledby="${lid}">${groupLabel({ ...f, icon: 'play' }, lid)}
      <div class="picks mode-picks">${f.options.map(v => `<button type="button" class="pick mode" data-v="${v}">${icon(info[v][0])}<span class="mode-name">${info[v][1]}</span><span class="mode-meta mono">${info[v][2]}</span></button>`).join('')}</div>
      <div class="series-row"><span>${t('Problems')}</span>
        <div class="stepper"><button type="button" class="step" data-d="-1" aria-label="${t('Less')}">−</button><output class="mono"></output><button type="button" class="step" data-d="1" aria-label="${t('More')}">+</button></div>
      </div></div>`);
    el.querySelectorAll('.mode').forEach(b => b.addEventListener('click', () => { s.mode = b.dataset.v; changed(); }));
    el.querySelectorAll('.series-row .step').forEach(b => b.addEventListener('click', () => { s.series = clamp(s.series + Number(b.dataset.d), 3, 50); changed(); }));
    el._sync = () => {
      pressAll(el, '.mode', v => v === s.mode);
      const meta = el.querySelector('.mode[data-v="series"] .mode-meta');
      if (meta) meta.textContent = String(s.series);
      el.querySelector('.series-row').hidden = s.mode !== 'series';
      el.querySelector('.series-row output').textContent = s.series;
    };
    return el;
  },

  seg(f, s, changed, d) {
    const lid = `l-${d.id}-${f.key}`;
    const el = html(`<div role="group" aria-labelledby="${lid}">${groupLabel(f, lid)}
      <div class="seg-bar">${f.options.map(([v, l]) => `<button type="button" class="seg-btn mono" data-v="${v}">${l}</button>`).join('')}</div></div>`);
    el.querySelectorAll('.seg-btn').forEach(b => b.addEventListener('click', () => { s[f.key] = b.dataset.v; changed(); }));
    el._sync = () => pressAll(el, '.seg-btn', v => v === s[f.key]);
    return el;
  },

  /** Interview sprint: each operation with its number ranges. */
  ops(f, s, changed, d) {
    const lid = `l-${d.id}-ops`;
    const rangeIn = k => `<input type="number" class="mono rng" data-k="${k}" min="1" max="9999" aria-label="${k}">`;
    const rows = [
      ['add', t('Addition'), `(${rangeIn('addLo1')} ${t('to')} ${rangeIn('addHi1')}) + (${rangeIn('addLo2')} ${t('to')} ${rangeIn('addHi2')})`],
      ['sub', t('Subtraction'), t('Addition problems in reverse.')],
      ['mul', t('Multiplication'), `(${rangeIn('mulLo1')} ${t('to')} ${rangeIn('mulHi1')}) × (${rangeIn('mulLo2')} ${t('to')} ${rangeIn('mulHi2')})`],
      ['div', t('Division'), t('Multiplication problems in reverse.')],
    ];
    const el = html(`<div role="group" aria-labelledby="${lid}">${groupLabel(f, lid)}
      <div class="ops">${rows.map(([k, name, body]) => `<div class="op-row" data-op="${k}">
        <label class="op-check"><input type="checkbox" data-op="${k}"><span>${name}</span></label><span class="op-body">${body}</span></div>`).join('')}</div></div>`);
    el.querySelectorAll('input[type=checkbox]').forEach(cb => cb.addEventListener('change', () => {
      s[cb.dataset.op] = cb.checked;
      if (!['add', 'sub', 'mul', 'div'].some(k => s[k])) { s[cb.dataset.op] = true; cb.checked = true; }
      changed();
    }));
    el.querySelectorAll('.rng').forEach(inp => inp.addEventListener('change', () => {
      s[inp.dataset.k] = clamp(Math.round(Number(inp.value) || 1), 1, 9999);
      changed();
    }));
    el._sync = () => {
      el.querySelectorAll('input[type=checkbox]').forEach(cb => { cb.checked = !!s[cb.dataset.op]; cb.closest('.op-row').classList.toggle('is-off', !cb.checked); });
      el.querySelectorAll('.rng').forEach(inp => { if (document.activeElement !== inp) inp.value = s[inp.dataset.k]; });
    };
    return el;
  },

  /** Tug of war: the two players' names, in their colours. Saved as typed; nothing else depends on them. */
  players(f, s, changed, d) {
    const lid = `l-${d.id}-players`;
    const el = html(`<div role="group" aria-labelledby="${lid}">${groupLabel(f, lid)}
      <div class="players">${[1, 2].map(n => `<label class="player p${n}">${icon('stick')}<input type="text" maxlength="16" autocomplete="off" spellcheck="false" data-k="p${n}" placeholder="${t('Player {n}', { n })}" aria-label="${t('Player {n}', { n })}"></label>`).join(`<span class="player-vs">${icon('rope')}</span>`)}</div></div>`);
    el.querySelectorAll('input').forEach(inp => inp.addEventListener('input', () => {
      s[inp.dataset.k] = inp.value.trim().slice(0, 16);
      store.saveSettings(d.id, s);
    }));
    el._sync = () => el.querySelectorAll('input').forEach(inp => { if (document.activeElement !== inp) inp.value = s[inp.dataset.k]; });
    return el;
  },

  presets(f, s, changed, d) {
    const lid = `l-${d.id}-presets`;
    const el = html(`<div role="group" aria-labelledby="${lid}">${groupLabel(f, lid)}
      <div class="levels">${d.presets.map((p, i) => {
        const tile = d.tile({ ...s, ...p.values });
        return `<button type="button" class="level${p.star ? ' is-star' : ''}" data-i="${i}"><span class="level-name">${p.star ? icon('star') : ''}${p.name}</span><span class="level-big mono">${tile.big}</span><span class="level-meta mono">${tile.small}</span></button>`;
      }).join('')}</div></div>`);
    el.querySelectorAll('.level').forEach(b => b.addEventListener('click', () => { Object.assign(s, d.presets[Number(b.dataset.i)].values); changed(); }));
    el._sync = () => el.querySelectorAll('.level').forEach(b => {
      const p = d.presets[Number(b.dataset.i)];
      b.setAttribute('aria-pressed', String(Object.entries(p.values).every(([k, v]) => s[k] === v)));
    });
    return el;
  },

  look(f, s, changed, d) {
    const lid = `l-${d.id}-look`;
    const opts = [['cut', t('Cut')], ['out', t('Fade out')], ['inout', t('Fade in + out')]];
    const el = html(`<div role="group" aria-labelledby="${lid}">${groupLabel({ ...f, icon: 'eye' }, lid)}
      <div class="picks trans-picks">${opts.map(([v, l]) => `<button type="button" class="pick trans" data-v="${v}">${profileIcon(v)}<span>${l}</span></button>`).join('')}</div>
      <svg class="slots" viewBox="0 0 300 74" role="img" aria-label="${t('How each number appears over time')}">
        <path class="slot-fill"/><path class="slot-base" d="M0 62.5H300"/>
        ${['47', '12', '35'].map((n, k) => `<text class="slot-num" data-k="${k}" y="46">${n}</text>`).join('')}
      </svg>
      <div class="mini-ranges">
        <label class="mini-range"><span>${t('On screen')}</span><input type="range" min="40" max="100" step="5" data-k="show"><output class="mono"></output></label>
        <label class="mini-range"><span>${t('Fade')}</span><input type="range" min="10" max="50" step="5" data-k="fadeLen"><output class="mono"></output></label>
      </div></div>`);
    el.querySelectorAll('.trans').forEach(b => b.addEventListener('click', () => { s.transition = b.dataset.v; changed(); }));
    el.querySelectorAll('input[type=range]').forEach(inp => inp.addEventListener('input', () => { s[inp.dataset.k] = Number(inp.value); changed(); }));
    const fill = el.querySelector('.slot-fill');
    el._sync = () => {
      pressAll(el, '.trans', v => v === s.transition);
      fill.setAttribute('d', slotPath(s.show, s.fadeLen, s.transition, 3, 100, 10, 62));
      el.querySelectorAll('.slot-num').forEach(tx => tx.setAttribute('x', String(Number(tx.dataset.k) * 100 + s.show / 2)));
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
    const opts = [['wood', t('Wood'), 'wood'], ['pick', t('Pick'), 'pick'], ['beep', t('Beep'), 'wave'], ['off', t('Off'), 'soundOff']];
    const el = html(`<div role="group" aria-labelledby="${lid}">${groupLabel({ ...f, icon: 'sound' }, lid)}
      <div class="picks sound-picks">${opts.map(([v, l, ic]) => `<button type="button" class="pick snd" data-v="${v}">${icon(ic)}<span>${l}</span></button>`).join('')}</div>
      <label class="mini-range"><span>${t('Volume')}</span><input type="range" min="5" max="100" step="5"><output class="mono"></output></label></div>`);
    const vol = el.querySelector('input');
    const sample = () => {
      if (s.sound === 'off') return;
      audio.unlock();
      const t0 = audio.clock() + 0.05;
      const gap = Math.min(Math.max(s.interval, 0.12), 0.5);
      [0, 1, 2].forEach(i => audio.play(s.sound, { at: t0 + i * gap, volume: s.volume / 100 }));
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

  color(f, s, changed, d) {
    const lid = `l-${d.id}-color`;
    const el = html(`<div role="group" aria-labelledby="${lid}">${groupLabel({ ...f, icon: 'eye' }, lid)}
      <div class="picks swatch-picks">${Object.entries(FLASH_COLORS).map(([k, c]) => `<button type="button" class="swatch${c.grid ? ' is-grid' : c.bg ? '' : ' is-auto'}" data-v="${k}"${c.bg ? ` style="--sw-bg:${c.bg};--sw-ink:${c.ink}"` : ''} aria-label="${t(c.name)}"><span class="mono">47</span><em>${t(c.name)}</em></button>`).join('')}</div></div>`);
    el.querySelectorAll('.swatch').forEach(b => b.addEventListener('click', () => { s.color = b.dataset.v; changed(); }));
    el._sync = () => pressAll(el, '.swatch', v => v === s.color);
    return el;
  },

  size(f, s, changed, d) {
    const lid = `l-${d.id}-size`;
    const el = html(`<div role="group" aria-labelledby="${lid}">${groupLabel({ ...f, icon: 'hash' }, lid)}
      <div class="picks size-picks">${Object.entries(FLASH_SIZES).map(([k, z]) => `<button type="button" class="pick size-pick" data-v="${k}" aria-label="${z.name}"><span class="mono" style="font-size:${Math.round(12 + z.k * 14)}px">47</span><em>${z.name}</em></button>`).join('')}</div></div>`);
    el.querySelectorAll('.size-pick').forEach(b => b.addEventListener('click', () => { s.size = b.dataset.v; changed(); }));
    el._sync = () => pressAll(el, '.size-pick', v => v === s.size);
    return el;
  },

  font(f, s, changed, d) {
    const lid = `l-${d.id}-font`;
    const el = html(`<div role="group" aria-labelledby="${lid}">${groupLabel({ ...f, icon: 'keyboard' }, lid)}
      <div class="picks font-picks">${Object.entries(FLASH_FONTS).map(([k, ff]) => `<button type="button" class="pick font-pick" data-v="${k}" aria-label="${t(ff.name)}"><span style="font-family:${ff.css}">47</span><em>${t(ff.name)}</em></button>`).join('')}</div></div>`);
    el.querySelectorAll('.font-pick').forEach(b => b.addEventListener('click', () => { s.font = b.dataset.v; changed(); }));
    el._sync = () => pressAll(el, '.font-pick', v => v === s.font);
    return el;
  },

  voice(f, s, changed, d) {
    const id = `c-${d.id}-voice`;
    const el = html(`<div>${label({ ...f, icon: 'user' }, id)}<div class="voice-row"><select id="${id}"></select>
      <button type="button" class="btn btn-small btn-ghost" id="voice-test">${icon('play')}<span>${t('Test')}</span></button></div></div>`);
    const sel = el.querySelector('select');
    const fill = () => {
      if (!hasSpeech()) {
        sel.innerHTML = `<option>${t('Not available in this browser')}</option>`;
        sel.disabled = true;
        el.querySelector('#voice-test').disabled = true;
        return;
      }
      const voices = speechVoices();
      sel.innerHTML = `<option value="">${t('Device default')}</option>${voices.map(v => `<option value="${esc(v.voiceURI)}">${esc(v.name)} (${esc(v.lang)})</option>`).join('')}`;
      sel.value = voices.some(v => v.voiceURI === s.voice) ? s.voice : '';
    };
    fill();
    if (hasSpeech()) speechSynthesis.onvoiceschanged = fill;
    sel.addEventListener('change', () => { s.voice = sel.value; changed(); });
    el.querySelector('#voice-test').addEventListener('click', () => {
      if (!hasSpeech()) return;
      const voices = speechVoices();
      const v = voices.find(x => x.voiceURI === s.voice) || voices.find(x => x.lang.startsWith(getLang()));
      const lang = v?.lang || getLang();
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
    <h2 id="stats-title">${icon('chart')}<span>${t('Your results')}</span></h2>
    <div class="stats-row">
      <div class="stat">
        <p class="stat-value mono${b ? '' : ' is-empty'}">${b ? esc(b.value) : icon('star')}</p>
        <p class="stat-label">${b ? esc(b.label) : t('Your best at this setup')}</p>
      </div>
      <figure class="bars-fig">
        <figcaption class="bars-cap">${t('Last runs')} · ${d.metricLabel}</figcaption>
        <div class="bars-plot">
          <span class="bars-max mono">${recent.length ? `${max}${unit}` : ''}</span>
          <div class="bars">${recent.length
            ? recent.map((e, i) => `<div class="bar-slot${i > recent.length - 4 ? ' tip-left' : ''}" tabindex="0" data-tip="${esc(d.entryText(e))} · ${esc(when(e.t))}" aria-label="${esc(d.entryText(e))}"><div class="bar" style="height:${Math.max(3, (vals[i] / max) * 100)}%"></div></div>`).join('')
            : `${[38, 55, 47, 70, 62, 80, 74, 88].map(h => `<div class="bar-slot is-ghost"><div class="bar" style="height:${h}%"></div></div>`).join('')}<p class="bars-empty">${t('Finish a run and it shows up here')}</p>`}</div>
        </div>
      </figure>
    </div>`;
}

route();
