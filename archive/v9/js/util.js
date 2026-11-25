// Shared helpers: random numbers, formatting and answer parsing.
import { groupSep, decimalSep, gap, locale, t } from './i18n.js';
// Large values use BigInt so 8-digit products and 10-digit sums stay exact.

export const randInt = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Random positive integer with exactly d digits (first digit never 0), as BigInt. */
export function randBig(d) {
  let s = String(randInt(1, 9));
  for (let i = 1; i < d; i++) s += randInt(0, 9);
  return BigInt(s);
}

/**
 * A run of d-digit numbers for flash, listening and visual anzan.
 * No number repeats the one just before it, and with subtraction on the
 * running total never drops below zero, as on an abacus.
 */
export function makeSequence({ digits, count, minus }) {
  const nums = [];
  let total = 0n;
  let prev = null;
  for (let i = 0; i < count; i++) {
    let n;
    let tries = 0;
    do { n = randBig(digits); } while (n === prev && ++tries < 50);
    const neg = minus && i > 0 && total >= n && Math.random() < 0.45;
    nums.push(neg ? -n : n);
    total += neg ? -n : n;
    prev = n;
  }
  return { nums, total };
}

export function groupDigits(str) {
  const parts = [];
  for (let i = str.length; i > 0; i -= 3) parts.unshift(str.slice(Math.max(0, i - 3), i));
  return parts;
}

/** Digits as HTML, split into groups of three with spacing (not commas) from 5 digits up. */
export function digitsHTML(n, minLen = 5) {
  const s = (n < 0n ? -n : n).toString();
  if (s.length < minLen) return s;
  return groupDigits(s).map(p => `<span class="grp">${p}</span>`).join('');
}

/** Plain text with thousands commas and a real minus sign. */
export function fmtBig(n) {
  const neg = n < 0n;
  return (neg ? '−' : '') + groupDigits((neg ? -n : n).toString()).join(groupSep());
}

/** Parse a typed whole number. Accepts spaces, commas and a leading minus. Returns BigInt or null. */
export function parseIntInput(str) {
  const clean = String(str).trim().replace(/[\s,_'’.]/g, '').replace(/^[−–]/, '-');
  if (!/^-?\d+$/.test(clean)) return null;
  return BigInt(clean);
}

/** Seconds for display: 0.107 s, 0.50 s, 7.50 s, 15.0 s. */
export function fmtSec(x, unit = true) {
  if (!Number.isFinite(x)) return '–';
  let str;
  if (x >= 10) str = x.toFixed(1);
  else {
    const r = Math.round(x * 1000) / 1000;
    str = Math.abs(r * 100 - Math.round(r * 100)) < 1e-6 ? r.toFixed(2) : r.toFixed(3);
  }
  str = str.replace('.', decimalSep());
  return unit ? `${str}${gap()}${t('s')}` : str;
}

/** m:ss for countdown clocks. */
export function mmss(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function esc(str) {
  return String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Integer square root of a BigInt. */
export function isqrt(n) {
  if (n < 2n) return n;
  let x = BigInt(Math.floor(Math.sqrt(Number(n))));
  while (x * x > n) x--;
  while ((x + 1n) * (x + 1n) <= n) x++;
  return x;
}

/**
 * Square-root task. World Cup rule: an answer E for sqrt(N) is right when
 * |E - sqrt(N)| <= 5e-6, i.e. half a unit in the last required place.
 * Here that tolerance follows the number of significant digits asked for.
 */
export function sqrtTask(radDigits, sig) {
  const n = randBig(radDigits);
  const intDigits = isqrt(n).toString().length;
  const frac = Math.max(0, sig - intDigits);
  const EXTRA = 6; // guard digits for the tolerance check
  const scale = 10n ** BigInt(frac + EXTRA);
  const root = isqrt(n * scale * scale); // sqrt(n) * scale, floored
  const rounded = (root + 5n * 10n ** BigInt(EXTRA - 1)) / 10n ** BigInt(EXTRA);
  const fmt = v => {
    if (!frac) return v.toString();
    const s = v.toString().padStart(frac + 1, '0');
    return `${s.slice(0, -frac)}.${s.slice(-frac)}`;
  };
  const answer = fmt(rounded);
  const half = 5n * 10n ** BigInt(EXTRA - 1); // half a unit in the last place, in guard-digit units
  function check(str) {
    let clean = String(str).trim().replace(/\s/g, '');
    if (!clean.includes('.') && /^\d+,\d+$/.test(clean)) clean = clean.replace(',', '.');
    if (!/^\d+(\.\d+)?$/.test(clean)) return { ok: false, given: clean };
    const [ip, fp = ''] = clean.split('.');
    const places = frac + EXTRA;
    const scaled = BigInt(ip + fp.padEnd(places, '0').slice(0, places));
    const diff = scaled > root ? scaled - root : root - scaled;
    // root is floored, so allow one guard unit of slack
    const ok = diff <= half + 1n;
    let right = 0;
    const want = answer.replace('.', '');
    const got = clean.replace('.', '');
    if (ip.length === answer.split('.')[0].length) while (right < want.length && got[right] === want[right]) right++;
    return { ok, given: clean, note: ok ? '' : t('{a} of {b} digits right', { a: right, b: want.length }) };
  }
  return { n, answer, sig, check };
}

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Uniformly random Gregorian date between 1 Jan y0 and 31 Dec y1. */
export function randomDate(y0, y1) {
  const a = Date.UTC(y0, 0, 1);
  const b = Date.UTC(y1, 11, 31);
  const days = Math.round((b - a) / 864e5);
  const dt = new Date(a + randInt(0, days) * 864e5);
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth(), d: dt.getUTCDate(), wd: dt.getUTCDay() };
}

export function when(ts) {
  const d = new Date(ts);
  const now = new Date();
  const time = d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) return t('Today {time}', { time });
  return d.toLocaleDateString(locale(), { day: 'numeric', month: 'short' });
}
