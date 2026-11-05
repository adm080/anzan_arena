// Every visible string goes through t('English text'). This lists strings that have no
// Russian entry in site/js/lang-ru.js (and Russian entries nothing uses any more).
// Run: node tools/check-i18n.mjs   (exit code 1 if something is missing)
import fs from 'node:fs';
import { RU } from '../site/js/lang-ru.js';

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
const have = new Set(Object.keys(RU));
const missing = [...keys].filter(k => !have.has(k));
const unused = [...have].filter(k => !keys.has(k));
console.log(`${keys.size} strings in the code, ${have.size} Russian entries`);
if (missing.length) console.log(`\nmissing Russian (${missing.length}):\n${missing.map(k => `  '${k}'`).join('\n')}`);
if (unused.length) console.log(`\nRussian entries nothing uses (${unused.length}):\n${unused.map(k => `  '${k}'`).join('\n')}`);
if (!missing.length && !unused.length) console.log('every string has a Russian translation');
process.exit(missing.length ? 1 : 0);
