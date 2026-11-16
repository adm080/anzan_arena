// The site's languages. Plain data (no browser code) so the Node tools can read it too.
// English is the default and lives at the root (anzanarena.com/flash-anzan); every other language
// has its own addresses under its code (anzanarena.com/es/flash-anzan), written by
// tools/build-pages.mjs. Its text lives in site/js/lang-<code>.js.
// To add a language: add it here, copy lang-ru.js to lang-<code>.js and translate the values and
// PLURALS, then run node tools/build-pages.mjs and node tools/check-i18n.mjs.
//   locale:   for dates, number separators and plural rules (Intl)
//   hreflang: the language tag for <html lang> and for search engines
//   gap:      what goes between a number and its word ("3 answers"; Japanese and Chinese use none)
export const LANGS = {
  en: { name: 'English', short: 'EN', locale: 'en-GB', hreflang: 'en' },
  ru: { name: 'Русский', short: 'RU', locale: 'ru-RU', hreflang: 'ru' },
  es: { name: 'Español', short: 'ES', locale: 'es', hreflang: 'es' },
  pt: { name: 'Português', short: 'PT', locale: 'pt-BR', hreflang: 'pt' },
  tr: { name: 'Türkçe', short: 'TR', locale: 'tr-TR', hreflang: 'tr' },
  id: { name: 'Bahasa Indonesia', short: 'ID', locale: 'id-ID', hreflang: 'id' },
  vi: { name: 'Tiếng Việt', short: 'VI', locale: 'vi-VN', hreflang: 'vi' },
  ja: { name: '日本語', short: 'JA', locale: 'ja-JP', hreflang: 'ja', gap: '' },
  zh: { name: '简体中文', short: 'ZH', locale: 'zh-CN', hreflang: 'zh-Hans', gap: '' },
};

export const DEFAULT_LANG = 'en';

/** The start of every address in a language: '' for English, '/es' for Spanish. */
export const langPrefix = lang => (lang === DEFAULT_LANG ? '' : `/${lang}`);

/** The language in an address ('/es/flash-anzan' -> 'es'), or null for an English address. */
export function langOfPath(pathname) {
  const m = /^\/([a-z]{2})(?=\/|$)/.exec(pathname);
  return m && m[1] !== DEFAULT_LANG && LANGS[m[1]] ? m[1] : null;
}

/** The address without its language part: '/es/flash-anzan' -> '/flash-anzan', '/es' -> '/'. */
export function stripLang(pathname) {
  return langOfPath(pathname) ? pathname.slice(3) || '/' : pathname;
}
