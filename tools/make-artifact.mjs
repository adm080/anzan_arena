// Builds the page for a claude.ai artifact preview from site/index.html.
// The artifact host wraps the page in its own <!doctype>/<html>/<head>/<body>, so those tags
// (and the charset/viewport metas) are removed; everything else stays.
// Run: node tools/make-artifact.mjs  ->  .artifact/index.html (git-ignored)
// Then publish .artifact/index.html with the Artifact tool, passing site/css/style.css and every
// site/js/*.js file as `files` (published paths css/style.css, js/<name>.js).
import fs from 'node:fs';

const src = fs.readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
let out = src;
for (const re of [/<!doctype html>\s*/i, /<html[^>]*>\s*/i, /<\/html>\s*/i, /<head>\s*/i, /<\/head>\s*/i, /<body>\s*/i, /<\/body>\s*/i,
  /<meta charset="utf-8">\s*/i, /<meta name="viewport"[^>]*>\s*/i]) out = out.replace(re, '');
// The artifact names itself from the first <title>; keep it short there.
out = out.replace(/<title>[^<]*<\/title>/, '<title>Anzan Arena</title>');
if (!out.includes('claude:viewport-fit-sides')) out = out.replace('</title>', '</title>\n<meta name="claude:viewport-fit-sides" content="cover">');
fs.mkdirSync(new URL('../.artifact/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL('../.artifact/index.html', import.meta.url), out);
console.log('wrote .artifact/index.html');
