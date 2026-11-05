// Streak effects: a flame badge that bumps, sparks that burst out, numbers that roll.
// Everything is CSS-driven and skipped when the viewer prefers reduced motion.
import { icon } from './icons.js';
import * as audio from './audio.js';
import { t } from './i18n.js';

const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export const flame = () => icon('flame', 'flame');

/** Streak milestones that earn a burst and a chime. */
export const isMilestone = n => [3, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100].includes(n) || (n > 100 && n % 50 === 0);

/** Restart a CSS animation by toggling its class. */
export function replay(el, cls) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

/** Sparks flying out from the centre of `el` (which must be position: relative). */
export function burst(el, { count = 12, spread = 48 } = {}) {
  if (!el || reduce()) return;
  const host = document.createElement('span');
  host.className = 'burst';
  host.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const r = spread * (0.65 + Math.random() * 0.45);
    const p = document.createElement('i');
    p.style.setProperty('--dx', `${(Math.cos(a) * r).toFixed(1)}px`);
    p.style.setProperty('--dy', `${(Math.sin(a) * r).toFixed(1)}px`);
    p.style.setProperty('--delay', `${(i % 3) * 35}ms`);
    host.append(p);
  }
  el.append(host);
  setTimeout(() => host.remove(), 1000);
}

/** Roll the number in `el` from one value to the next, odometer style. */
export function roll(el, from, to) {
  if (!el) return;
  if (reduce() || from === to) { el.textContent = to; return; }
  el.innerHTML = `<span class="roll-out">${from}</span><span class="roll-in">${to}</span>`;
  setTimeout(() => { el.textContent = to; }, 650);
}

/** The "N in a row" badge for answer streaks. */
export function streakBadgeHTML(n, broken = 0) {
  if (n >= 1) return `<span class="streak-badge" aria-live="polite">${flame()}<b class="mono">${n}</b><span>${t('streak')}</span></span>`;
  if (broken >= 1) return `<span class="streak-badge is-broken">${flame()}<span>${t('streak ended at {n}', { n: `<b class="mono">${broken}</b>` })}</span></span>`;
  return '';
}

/** Animate a freshly rendered badge: bump every time, sparks and a chime on milestones. */
export function celebrateBadge(badge, n, volume = 0.5) {
  if (!badge || badge.classList.contains('is-broken')) { replay(badge, 'is-shake'); return; }
  replay(badge, 'is-bump');
  if (isMilestone(n)) {
    badge.classList.add('is-milestone');
    burst(badge, { count: 16, spread: 64 });
    if (volume) audio.play('streak', { volume });
  }
}
