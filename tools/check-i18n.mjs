// Every visible string goes through t('English text'). For every language in
// site/js/languages.js this lists strings with no entry in site/js/lang-<lang>.js, entries nothing
// uses any more, translations whose {placeholders} differ from the English text, and missing
// plural words (PLURALS).
// Run: node tools/check-i18n.mjs   (exit code 1 if something is missing or broken)
import fs from 'node:fs';
import { LANGS, DEFAULT_LANG } from '../site/js/languages.js';

const dir = new URL('../site/js/', import.meta.url);
const keys = new Set();
for (const f of fs.readdirSync(dir).filter(n => n.endsWith('.js') && !n.startsWith('lang-'))) {
  const src = fs.readFileSync(new URL(f, dir), 'utf8');
  for (const m of src.matchAll(/\bt\(\s*'((?:[^'\\]|\\.)*)'/g)) keys.add(m[1].replace(/\\'/g, "'"));
  // colour and font names are translated as t(c.name) / t(ff.name)
  for (const block of src.matchAll(/export const FLASH_(?:COLORS|FONTS) = \{([\s\S]*?)\n\};/g)) {
    for (const m of block[1].matchAll(/name: '([^']+)'/g)) keys.add(m[1]);
  }
}
const PLURAL_WORDS = ['answer', 'number', 'digit', 'task', 'problem', 'minute', 'step'];
const holes = s => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(',');

let bad = 0;
console.log(`${keys.size} strings in the code`);
for (const [lang, info] of Object.entries(LANGS)) {
  if (lang === DEFAULT_LANG) continue;
  const { STRINGS, PLURALS } = await import(`../site/js/lang-${lang}.js`);
  const have = new Set(Object.keys(STRINGS));
  const missing = [...keys].filter(k => !have.has(k));
  const unused = [...have].filter(k => !keys.has(k));
  const broken = [...have].filter(k => holes(k) !== holes(STRINGS[k]) || !STRINGS[k].trim());
  const categories = new Intl.PluralRules(info.locale).resolvedOptions().pluralCategories;
  const noPlural = PLURAL_WORDS.filter(w => !PLURALS?.[w] || categories.some(c => !(PLURALS[w][c] ?? PLURALS[w].other)));
  const problems = missing.length + broken.length + noPlural.length;
  bad += problems;
  console.log(`\n${lang} (${info.name}): ${have.size} entries${problems || unused.length ? '' : ', all good'}`);
  if (missing.length) console.log(`  missing (${missing.length}):\n${missing.map(k => `    '${k}'`).join('\n')}`);
  if (broken.length) console.log(`  {placeholders} differ from English or empty (${broken.length}):\n${broken.map(k => `    '${k}' -> '${STRINGS[k]}'`).join('\n')}`);
  if (noPlural.length) console.log(`  PLURALS missing a word or a form (${categories.join('/')}): ${noPlural.join(', ')}`);
  if (unused.length) console.log(`  entries nothing uses (${unused.length}):\n${unused.map(k => `    '${k}'`).join('\n')}`);
}
console.log(bad ? `\n${bad} problems` : '\nevery string is translated in every language');
process.exit(bad ? 1 : 0);
