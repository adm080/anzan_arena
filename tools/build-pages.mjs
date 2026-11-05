// Writes one HTML file per page so every address has its own title, description and link
// preview for search engines and shared links: site/index.html (home), site/<slug>.html (each
// event, About, Privacy), site/404.html and site/sitemap.xml. The pages and their text live in
// site/js/pages.js; site/index.html is the template (edit the page shell there, then run this).
// Cloudflare serves site/flash-anzan.html at https://anzanarena.com/flash-anzan.
// Run: node tools/build-pages.mjs           (write the files)
//      node tools/build-pages.mjs --check   (exit code 1 if a file is out of date)
import fs from 'node:fs';
import { PAGES, LINKS, SITE_URL, titleOf } from '../site/js/pages.js';

const SITE = new URL('../site/', import.meta.url);
const check = process.argv.includes('--check');
const template = fs.readFileSync(new URL('index.html', SITE), 'utf8');

const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fill = text => esc(text).replace(/\{(\w+)\}/g, (m, k) => (LINKS[k] ? `<a href="${LINKS[k].href}">${esc(LINKS[k].label)}</a>` : m));
const urlOf = page => `${SITE_URL}/${page.slug}`;
const NEEDS_JS = '<p>Anzan Arena needs JavaScript. / Для работы Anzan Arena нужен JavaScript.</p>';

function setTag(html, re, value, name) {
  if (!re.test(html)) throw new Error(`site/index.html has no ${name}`);
  return html.replace(re, (_, a, b) => `${a}${esc(value)}${b}`);
}

/** The page shell with this page's head tags and, for visitors without JavaScript, its text. */
function pageHTML(page) {
  let html = template;
  html = setTag(html, /(<title>)[^<]*(<\/title>)/, titleOf(page), '<title>');
  html = setTag(html, /(<meta name="description" content=")[^"]*(">)/, page.description, 'meta description');
  html = setTag(html, /(<meta property="og:title" content=")[^"]*(">)/, titleOf(page), 'og:title');
  html = setTag(html, /(<meta property="og:description" content=")[^"]*(">)/, page.description, 'og:description');
  html = setTag(html, /(<link rel="canonical" href=")[^"]*(">)/, urlOf(page), 'canonical link');
  html = setTag(html, /(<meta property="og:url" content=")[^"]*(">)/, urlOf(page), 'og:url');
  const text = page.sections.map(s => `${s.h ? `<h2>${esc(s.h)}</h2>` : ''}${s.p.map(p => `<p>${fill(p)}</p>`).join('')}`).join('');
  return html.replace(/<noscript>[\s\S]*?<\/noscript>/, `<noscript><div class="wrap noscript"><h1>${esc(page.title)}</h1>${text}${NEEDS_JS}</div></noscript>`);
}

/** Served by Cloudflare for any unknown address (wrangler.jsonc: not_found_handling). */
function notFoundHTML() {
  let html = pageHTML({ id: '404', slug: '', title: 'Page not found', description: 'This page does not exist.', sections: [] });
  html = html.replace(/<link rel="canonical"[^>]*>\n/, '').replace(/<meta property="og:url"[^>]*>\n/, '');
  // <base> keeps css/ and js/ working at deeper addresses such as /old/page.
  return html.replace('<meta charset="utf-8">\n', '<meta charset="utf-8">\n<base href="/">\n<meta name="robots" content="noindex">\n');
}

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${PAGES.map(p => `  <url><loc>${urlOf(p)}</loc></url>`).join('\n')}
</urlset>
`;

const files = {
  ...Object.fromEntries(PAGES.map(p => [p.slug ? `${p.slug}.html` : 'index.html', pageHTML(p)])),
  '404.html': notFoundHTML(),
  'sitemap.xml': sitemap,
};

let stale = 0;
for (const [name, content] of Object.entries(files)) {
  const file = new URL(name, SITE);
  const old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  if (old === content) continue;
  if (check) { console.log(`out of date: site/${name}`); stale++; continue; }
  fs.writeFileSync(file, content);
  console.log(`wrote site/${name}`);
}
if (check) console.log(stale ? '\nrun: node tools/build-pages.mjs' : `all ${Object.keys(files).length} pages up to date`);
process.exit(stale ? 1 : 0);
