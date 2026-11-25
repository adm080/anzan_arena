// Interface language. Code uses the English text as the key: t('Start') -> 'Старт'.
// A missing translation falls back to English, so nothing breaks while adding languages.
// Changing language loads the page again, so text built when modules load is always right.
// The languages are listed in languages.js; each one's text is in lang-<code>.js, and only the
// language in use is downloaded.
import { LANGS, DEFAULT_LANG, langPrefix, langOfPath, stripLang } from './languages.js';

export { LANGS };

const KEY = 'anzan-arena/lang';
// The artifact preview has no per-language addresses (see main.js), so it goes by the saved choice.
const HASH = !!window.HASH_ROUTES;

function savedLang() {
  let s = '';
  try { s = localStorage.getItem(KEY) || ''; } catch { /* storage blocked */ }
  return LANGS[s] ? s : null;
}
function deviceLang() {
  const list = navigator.languages?.length ? navigator.languages : [navigator.language || ''];
  for (const l of list) {
    const code = l.slice(0, 2).toLowerCase();
    if (LANGS[code]) return code;
  }
  return null;
}

// An address with a language (/es/flash-anzan) shows that language. An English address shows
// the visitor's saved choice, else their device language; main.js then moves the address to
// that language's address (/flash-anzan -> /es/flash-anzan).
const lang = (!HASH && langOfPath(location.pathname)) || savedLang() || deviceLang() || DEFAULT_LANG;
document.documentElement.lang = LANGS[lang].hreflang;

const EN_PLURALS = {
  answer: { one: 'answer', other: 'answers' }, number: { one: 'number', other: 'numbers' },
  digit: { one: 'digit', other: 'digits' }, task: { one: 'task', other: 'tasks' },
  problem: { one: 'problem', other: 'problems' }, minute: { one: 'minute', other: 'minutes' },
  step: { one: 'step', other: 'steps' },
};
const { STRINGS, PLURALS } = lang === DEFAULT_LANG ? { STRINGS: {}, PLURALS: EN_PLURALS } : await import(`./lang-${lang}.js`);

export const getLang = () => lang;
/** BCP 47 locale for dates, numbers and speech. */
export const locale = () => LANGS[lang].locale;
/** '' on English addresses, '/es' on Spanish ones. */
export const addressPrefix = () => (HASH ? '' : langPrefix(lang));

export function setLang(next) {
  if (!LANGS[next] || next === lang) return;
  try { localStorage.setItem(KEY, next); } catch { /* storage blocked: the address still carries the language */ }
  if (HASH) location.reload();
  else location.assign(`${langPrefix(next)}${stripLang(location.pathname)}${location.search}`);
}

/** Translate, then fill {name} placeholders. */
export function t(text, vars) {
  let out = STRINGS[text] ?? text;
  if (vars) out = out.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? vars[k] : `{${k}}`));
  return out;
}

/* Plural forms follow each language's own rules (Intl.PluralRules): English one/other,
   Russian one/few/many (1 ответ, 2 ответа, 5 ответов), Japanese and Chinese one form. */
const pluralRules = new Intl.PluralRules(locale());
export function word(n, key) {
  const forms = PLURALS[key] || EN_PLURALS[key];
  if (!forms) return key;
  return forms[pluralRules.select(Number(n))] ?? forms.other ?? forms.many ?? Object.values(forms)[0];
}
/** What goes between a number and its word or unit: a space, none in Japanese and Chinese. */
export const gap = () => LANGS[lang].gap ?? ' ';
/** "3 answers", "3 ответа", "3問". */
export const tn = (n, key) => `${n}${gap()}${word(n, key)}`;

/* Separators as the language writes them: 1,234.5 in English, 1 234,5 in Russian, 1.234,5 in Spanish. */
const numParts = new Intl.NumberFormat(locale()).formatToParts(1234567.5);
const GROUP = numParts.find(p => p.type === 'group')?.value ?? ',';
const DECIMAL = numParts.find(p => p.type === 'decimal')?.value ?? '.';
/** Thousands separator. */
export const groupSep = () => GROUP;
/** Decimal mark. */
export const decimalSep = () => DECIMAL;

/** Weekday name for JS weekday number (0 = Sunday). */
export function weekdayName(wd, style = 'long') {
  const d = new Date(Date.UTC(2023, 0, 1 + wd)); // 1 Jan 2023 was a Sunday
  const s = new Intl.DateTimeFormat(locale(), { weekday: style, timeZone: 'UTC' }).format(d);
  return s.charAt(0).toLocaleUpperCase(locale()) + s.slice(1);
}
/** A date in words in the interface language, e.g. "8 Dec 1721" / "8 дек. 1721 г.". */
export function dateWords(y, m, d) {
  return new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m, d)));
}
export function monthName(m, style = 'long') {
  const s = new Intl.DateTimeFormat(locale(), { month: style, timeZone: 'UTC' }).format(new Date(Date.UTC(2023, m, 15)));
  return s.replace('.', '');
}
