// Interface language. Code uses the English text as the key: t('Start') -> 'Старт'.
// A missing translation falls back to English, so nothing breaks while adding languages.
// Changing language reloads the page, so text built when modules load is always right.
import { RU } from './lang-ru.js';

const KEY = 'anzan-arena/lang';
export const LANGS = { en: { name: 'English', short: 'EN' }, ru: { name: 'Русский', short: 'RU' } };
const DICTS = { ru: RU };

let lang = 'en';
try { lang = localStorage.getItem(KEY) || ''; } catch { lang = ''; }
if (!LANGS[lang]) lang = (navigator.language || 'en').slice(0, 2).toLowerCase();
if (!LANGS[lang]) lang = 'en';
document.documentElement.lang = lang;

export const getLang = () => lang;
/** BCP 47 locale for dates and speech. */
export const locale = () => ({ en: 'en-GB', ru: 'ru-RU' }[lang] || 'en-GB');

export function setLang(next) {
  if (!LANGS[next] || next === lang) return;
  try { localStorage.setItem(KEY, next); } catch { /* storage blocked: the choice lasts until reload */ }
  location.reload();
}

/** Translate, then fill {name} placeholders. */
export function t(text, vars) {
  let out = DICTS[lang]?.[text] ?? text;
  if (vars) out = out.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? vars[k] : `{${k}}`));
  return out;
}

/* Plural forms: English one/many; Russian one/few/many (1 ответ, 2 ответа, 5 ответов). */
const PLURALS = {
  en: {
    answer: ['answer', 'answers'], number: ['number', 'numbers'], digit: ['digit', 'digits'],
    task: ['task', 'tasks'], problem: ['problem', 'problems'], minute: ['minute', 'minutes'],
  },
  ru: {
    answer: ['ответ', 'ответа', 'ответов'], number: ['число', 'числа', 'чисел'], digit: ['цифра', 'цифры', 'цифр'],
    task: ['задача', 'задачи', 'задач'], problem: ['пример', 'примера', 'примеров'], minute: ['минута', 'минуты', 'минут'],
  },
};
export function word(n, key) {
  const forms = PLURALS[lang]?.[key] || PLURALS.en[key] || [key, key];
  if (lang === 'ru') {
    const a = Math.abs(n) % 100;
    const b = a % 10;
    if (a > 10 && a < 20) return forms[2];
    if (b === 1) return forms[0];
    if (b >= 2 && b <= 4) return forms[1];
    return forms[2];
  }
  return n === 1 ? forms[0] : forms[1];
}
/** "3 answers", "3 ответа". */
export const tn = (n, key) => `${n} ${word(n, key)}`;

/** Thousands separator: comma in English, a no-break space in Russian. */
export const groupSep = () => (lang === 'ru' ? ' ' : ',');

/** Weekday name for JS weekday number (0 = Sunday). */
export function weekdayName(wd, style = 'long') {
  const d = new Date(Date.UTC(2023, 0, 1 + wd)); // 1 Jan 2023 was a Sunday
  const s = new Intl.DateTimeFormat(locale(), { weekday: style, timeZone: 'UTC' }).format(d);
  return s.charAt(0).toUpperCase() + s.slice(1);
}
/** A date in words in the interface language, e.g. "8 Dec 1721" / "8 дек. 1721 г.". */
export function dateWords(y, m, d) {
  return new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m, d)));
}
export function monthName(m, style = 'long') {
  const s = new Intl.DateTimeFormat(locale(), { month: style, timeZone: 'UTC' }).format(new Date(Date.UTC(2023, m, 15)));
  return s.replace('.', '');
}
