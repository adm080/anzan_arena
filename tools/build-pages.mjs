// Writes one HTML file per page and language so every address has its own title, description and
// link preview for search engines and shared links:
//   English at the root:      site/index.html (home), site/<slug>.html, site/404.html
//   every other language:     site/<lang>/index.html, site/<lang>/<slug>.html, site/<lang>/404.html
//   and site/sitemap.xml with every address.
// The pages and their text live in site/js/pages.js, the languages in site/js/languages.js and
// their translations in site/js/lang-<lang>.js; site/index.html is the template (edit the page
// shell there, then run this). Cloudflare serves site/es/flash-anzan.html at
// https://anzanarena.com/es/flash-anzan, and site/es/404.html for unknown addresses under /es/.
// Each page lists its other languages (<link rel="alternate" hreflang>) so search engines show
// people the page in their own language.
// Run: node tools/build-pages.mjs           (write the files)
//      node tools/build-pages.mjs --check   (exit code 1 if a file is out of date)
import fs from 'node:fs';
import { PAGES, LINKS, SITE_URL, NEEDS_JS, titleOf } from '../site/js/pages.js';
import { LANGS, DEFAULT_LANG, langPrefix } from '../site/js/languages.js';

const SITE = new URL('../site/', import.meta.url);
const check = process.argv.includes('--check');
const template = fs.readFileSync(new URL('index.html', SITE), 'utf8');

const STRINGS = { [DEFAULT_LANG]: {} };
for (const lang of Object.keys(LANGS)) {
  if (lang !== DEFAULT_LANG) STRINGS[lang] = (await import(`../site/js/lang-${lang}.js`)).STRINGS;
}

const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const urlOf = (page, lang) => `${SITE_URL}${langPrefix(lang)}/${page.slug}`;

function setTag(html, re, value, name) {
  if (!re.test(html)) throw new Error(`site/index.html has no ${name}`);
  return html.replace(re, (_, a, b) => `${a}${esc(value)}${b}`);
}

/** The page shell with this page's head tags and, for visitors without JavaScript, its text. */
function pageHTML(page, lang) {
  const tr = text => STRINGS[lang][text] ?? text;
  const fill = text => esc(tr(text)).replace(/\{(\w+)\}/g, (m, k) => (LINKS[k] ? `<a href="${LINKS[k].href}">${esc(tr(LINKS[k].label))}</a>` : m));
  const title = titleOf(page, tr);
  const description = tr(page.description);
  let html = template;
  html = setTag(html, /(<html lang=")[^"]*(")/, LANGS[lang].hreflang, '<html lang>');
  html = setTag(html, /(<title>)[^<]*(<\/title>)/, title, '<title>');
  html = setTag(html, /(<meta name="description" content=")[^"]*(">)/, description, 'meta description');
  html = setTag(html, /(<meta property="og:title" content=")[^"]*(">)/, title, 'og:title');
  html = setTag(html, /(<meta property="og:description" content=")[^"]*(">)/, description, 'og:description');
  html = setTag(html, /(<link rel="canonical" href=")[^"]*(">)/, urlOf(page, lang), 'canonical link');
  html = setTag(html, /(<meta property="og:url" content=")[^"]*(">)/, urlOf(page, lang), 'og:url');
  // The same page in every language, and English for everyone else (x-default).
  html = html.replace(/<link rel="alternate" hreflang="[^"]*" href="[^"]*">\n/g, '');
  const alternates = [...Object.entries(LANGS).map(([l, v]) => [v.hreflang, urlOf(page, l)]), ['x-default', urlOf(page, DEFAULT_LANG)]]
    .map(([code, url]) => `<link rel="alternate" hreflang="${code}" href="${url}">\n`).join('');
  html = html.replace(/(<meta property="og:url"[^>]*>\n)/, `$1${alternates}`);
  // Start downloading the language's text together with the page code, not after it.
  html = html.replace(/<link rel="modulepreload"[^>]*>\n/g, '');
  if (lang !== DEFAULT_LANG) html = html.replace(/(<script type="module" src="[^"]*main\.js"><\/script>\n)/, `$1<link rel="modulepreload" href="/js/lang-${lang}.js">\n`);
  // Root-based paths to css/, js/ and the icons: pages one folder down (/es/flash-anzan) need them,
  // and so does an English page whose address main.js moves to /es/… (the icon loads after that).
  // tools/make-artifact.mjs turns them back into relative paths for the artifact preview.
  html = html.replace(/\b(href|src)="(?!https?:|\/|#|mailto:)([^"]+)"/g, '$1="/$2"');
  const text = page.sections.map(s => `${s.h ? `<h2>${esc(tr(s.h))}</h2>` : ''}${s.p.map(p => `<p>${fill(p)}</p>`).join('')}`).join('');
  return html.replace(/<noscript>[\s\S]*?<\/noscript>/, `<noscript><div class="wrap noscript"><h1>${esc(tr(page.title))}</h1>${text}<p>${esc(tr(NEEDS_JS))}</p></div></noscript>`);
}

/** Served by Cloudflare for any unknown address (wrangler.jsonc: not_found_handling). */
function notFoundHTML(lang) {
  let html = pageHTML({ id: '404', slug: '', title: 'Page not found', description: 'This page does not exist. It may have moved.', sections: [] }, lang);
  html = html.replace(/<link rel="canonical"[^>]*>\n/, '').replace(/<meta property="og:url"[^>]*>\n/, '').replace(/<link rel="alternate" hreflang[^>]*>\n/g, '');
  // <base> keeps css/ and js/ working at deeper addresses such as /old/page.
  return html.replace('<meta charset="utf-8">\n', '<meta charset="utf-8">\n<base href="/">\n<meta name="robots" content="noindex">\n');
}

const fileOf = (page, lang) => `${lang === DEFAULT_LANG ? '' : `${lang}/`}${page.slug || 'index'}.html`;

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${Object.keys(LANGS).flatMap(lang => PAGES.map(p => `  <url><loc>${urlOf(p, lang)}</loc>${Object.entries(LANGS).map(([l, v]) => `<xhtml:link rel="alternate" hreflang="${v.hreflang}" href="${urlOf(p, l)}"/>`).join('')}</url>`)).join('\n')}
</urlset>
`;

const files = { 'sitemap.xml': sitemap };
for (const lang of Object.keys(LANGS)) {
  for (const p of PAGES) files[fileOf(p, lang)] = pageHTML(p, lang);
  files[fileOf({ slug: '404' }, lang)] = notFoundHTML(lang);
}

let stale = 0;
for (const [name, content] of Object.entries(files)) {
  const file = new URL(name, SITE);
  const old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  if (old === content) continue;
  if (check) { console.log(`out of date: site/${name}`); stale++; continue; }
  fs.mkdirSync(new URL('.', file), { recursive: true });
  fs.writeFileSync(file, content);
  console.log(`wrote site/${name}`);
}
if (check) console.log(stale ? '\nrun: node tools/build-pages.mjs' : `all ${Object.keys(files).length} pages up to date`);
process.exit(stale ? 1 : 0);
