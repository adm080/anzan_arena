// Browser smoke test: serves site/ itself, then plays through the main features in Chromium.
// Run: node tests/smoke.cjs            (Playwright and Chromium are preinstalled in Claude cloud
//      node tests/smoke.cjs archive/v6  sessions; elsewhere: npm i -D playwright && npx playwright install chromium)
// Screenshots go to tests/screenshots/ (git-ignored). Exit code 1 if any check fails.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { playTug } = require('./tug.cjs');

const ROOT = path.resolve(__dirname, '..', process.argv[2] || 'site');
const SHOTS = path.join(__dirname, 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain', '.xml': 'application/xml' };

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  let file = path.join(ROOT, p);
  let status = 200;
  // As on Cloudflare: /flash-anzan is served from flash-anzan.html, /es redirects to /es/, and
  // unknown addresses get the nearest 404.html (/es/nope -> es/404.html, else the root one).
  if (!path.extname(file) && fs.existsSync(`${file}.html`)) file += '.html';
  if (file.startsWith(ROOT) && fs.existsSync(path.join(file, 'index.html')) && !p.endsWith('/')) { res.writeHead(307, { location: `${p}/` }); res.end(); return; }
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    const near = path.join(ROOT, p.split('/')[1] || '', '404.html');
    file = near.startsWith(ROOT) && fs.existsSync(near) ? near : path.join(ROOT, '404.html');
    status = 404;
    if (!fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  }
  res.writeHead(status, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
  if (!ok) failed++;
};

// Records every number the flash screen shows, tagged with the problem index window.__k.
const WATCH = `window.__seen = []; window.__k = 0;
  new MutationObserver(() => {
    const el = document.querySelector('#stage .flash-num');
    const t = el && el.textContent.trim();
    if (t && window.__seen[window.__seen.length - 1] !== t + '@' + window.__k) window.__seen.push(t + '@' + window.__k);
  }).observe(document.getElementById('stage'), { subtree: true, childList: true, characterData: true });`;

server.listen(0, '127.0.0.1', async () => {
  const BASE = `http://127.0.0.1:${server.address().port}/`;
  // v8+ has a real address per page (site/js/pages.js); older versions in archive/ use #ids.
  const pagesFile = path.join(ROOT, 'js', 'pages.js');
  const { PAGES = null, SITE_URL, titleOf } = fs.existsSync(pagesFile) ? await import(require('url').pathToFileURL(pagesFile)) : {};
  const addr = id => { const p = PAGES?.find(x => x.id === id); return p ? BASE + p.slug : `${BASE}#${id}`; };
  const escHtml = v => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL });
  const errors = [];
  const watch = page => {
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => {
      if (m.type() !== 'error') return;
      const url = m.location()?.url || '';
      if (/fonts\.(googleapis|gstatic)\.com/.test(url)) return; // offline fonts are not a site error
      if (url.endsWith('/no/such/page')) return; // the 404 the not-found check asks for on purpose
      errors.push(url ? `${m.text()} [${url}]` : m.text());
    });
  };
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: 'dark', locale: 'en-GB' });
    const page = await ctx.newPage();
    watch(page);

    // home, first visit
    await page.goto(BASE, { waitUntil: 'networkidle' });
    const hasTug = PAGES?.some(p => p.id === 'tug-of-war');
    const eventCount = hasTug ? 10 : 9;
    check(`home: ${eventCount} event cards and the World Cup banner`, (await page.locator('.card').count()) === eventCount && (await page.locator('.wc-banner').count()) === 1);
    check('light mode on a first visit, even on a dark device', (await page.evaluate(() => document.documentElement.dataset.theme)) === 'light');
    await page.screenshot({ path: path.join(SHOTS, 'home.png') });

    // every event page opens
    const ids = ['flash-anzan', 'listening-anzan', 'visual-anzan', 'mcwc-addition', 'mcwc-multiplication', 'square-roots', 'calendar-dates', 'exact-division', 'interview-sprint', 'world-cup'];
    if (hasTug) ids.push('tug-of-war');
    let opened = 0;
    for (const id of ids) {
      await page.goto(addr(id));
      await page.waitForSelector('#start', { timeout: 5000 }).then(() => opened++).catch(() => {});
    }
    check('every event page opens', opened === ids.length, `${opened}/${ids.length}`);

    // flash anzan: owner's defaults, then two right answers and a wrong one -> streak 1, 2, ended
    await page.goto(addr('flash-anzan'));
    await page.waitForSelector('.ctl-num');
    const summary = await page.textContent('#summary');
    check('flash defaults: 1 digit, 10 numbers, 0.8 s, series of 5', summary.includes('1d × 10') && summary.includes('0.80 s') && (await page.locator('.mode[data-v="series"][aria-pressed="true"]').count()) === 1, summary);
    check('flash: no total time shown', !/in all|total/i.test(summary));
    await page.click('.mode[data-v="practice"]');
    await page.fill('#c-flash-anzan-count', '5');
    await page.fill('#c-flash-anzan-interval', '0.2');
    await page.locator('#c-flash-anzan-interval').blur();
    await page.evaluate(WATCH);
    await page.click('#start');
    const badges = [];
    for (let k = 0; k < 3; k++) {
      await page.evaluate(i => { window.__k = i; }, k);
      await page.waitForSelector('#answer-input', { state: 'visible', timeout: 10000 });
      const nums = await page.evaluate(i => window.__seen.filter(x => x.endsWith('@' + i)).map(x => Number(x.split('@')[0].replace('−', '-'))), k);
      const total = nums.reduce((a, b) => a + b, 0);
      await page.fill('#answer-input', String(k < 2 ? total : total + 1));
      await page.keyboard.press('Enter');
      await page.waitForSelector('.verdict-head');
      badges.push((await page.textContent('.streak-badge')).replace(/\s+/g, ''));
      if (k === 0) await page.screenshot({ path: path.join(SHOTS, 'flash-verdict.png') });
      if (k < 2) await page.keyboard.press('Enter');
    }
    check('flash: streak counts each right answer and ends on a miss', badges[0] === '1streak' && badges[1] === '2streak' && badges[2] === 'streakendedat2', badges.join(' | '));
    check('flash: answer column lists the numbers', (await page.locator('.seq-col li').count()) === 5);
    await page.keyboard.press('Escape');

    // World Cup addition: 1 right + 1 wrong = score 0 (+1 / -1 rule)
    await page.goto(addr('mcwc-addition'));
    await page.waitForSelector('.ctl-num');
    await page.fill('#c-mcwc-addition-tasks', '2');
    await page.locator('#c-mcwc-addition-tasks').blur();
    await page.click('#start');
    await page.waitForSelector('#task', { state: 'visible' });
    const rows = await page.$$eval('#stage .column .val', els => els.map(e => e.textContent));
    await page.fill('#sheet-input', rows.reduce((a, r) => a + BigInt(r), 0n).toString());
    await page.keyboard.press('Enter');
    await page.fill('#sheet-input', '5');
    await page.keyboard.press('Enter');
    await page.click('#finish');
    await page.waitForSelector('.summary-big');
    check('addition: right minus wrong scoring', (await page.textContent('.summary-big')).trim() === '0');
    await page.click('[data-act="settings"]');

    // calendar: 4 right then 1 wrong -> score 4 (counted until the 2nd mistake, 1 mistake allowed)
    await page.goto(addr('calendar-dates'));
    await page.waitForSelector('#start');
    await page.click('#start');
    await page.waitForSelector('#stage .date', { timeout: 5000 });
    for (const good of [1, 1, 1, 1, 0]) {
      const [d, m, y] = (await page.textContent('#stage .date')).trim().split('-').map(Number);
      const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
      const key = wd === 0 ? 7 : wd;
      await page.keyboard.press(String(good ? key : (key % 7) + 1));
      await page.waitForTimeout(60);
    }
    await page.keyboard.press('Escape');
    await page.waitForSelector('.summary-big');
    check('calendar: World Cup scoring', (await page.textContent('.summary-big')).trim() === '4');
    await page.click('[data-act="settings"]');

    // interview sprint: solve 5 -> score 5
    await page.goto(addr('interview-sprint'));
    await page.waitForSelector('#start');
    check('sprint: Zetamac default ranges', (await page.$$eval('.rng', els => els.map(e => e.value).join(','))) === '2,100,2,100,2,12,2,100');
    await page.click('#start');
    await page.waitForSelector('#stage .sprint-line:not([hidden])', { timeout: 5000 });
    for (let i = 0; i < 5; i++) {
      const [a, op, b] = (await page.textContent('#stage #q')).trim().split(' ');
      const A = Number(a); const B = Number(b);
      await page.fill('#rapid-input', String(op === '+' ? A + B : op === '−' ? A - B : op === '×' ? A * B : A / B));
      await page.waitForTimeout(40);
    }
    await page.keyboard.press('Escape');
    await page.waitForSelector('.summary-big');
    check('sprint: score counts solved problems', (await page.textContent('.summary-big')).trim() === '5');
    await page.click('[data-act="settings"]');

    if (hasTug) await playTug({ browser, base: BASE, shots: SHOTS, watch, check });

    // World Cup mode, short: one right answer in each round -> 32.47 points
    await page.goto(addr('world-cup'));
    await page.waitForSelector('.ctl-seg');
    await page.click('.ctl-seg .seg-btn[data-v="short"]');
    await page.click('#start');
    await page.waitForSelector('#wc-go');
    await page.click('#wc-go');
    await page.waitForSelector('#stage .date', { timeout: 5000 });
    for (let i = 0; i < 3; i++) {
      const [d, m, y] = (await page.textContent('#stage .date')).trim().split('-').map(Number);
      const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
      await page.keyboard.press(String(wd === 0 ? 7 : wd));
      await page.waitForTimeout(50);
    }
    await page.keyboard.press('Escape');
    await page.waitForSelector('.summary-big');
    await page.click('[data-act="again"]');
    for (const kind of ['add', 'mul', 'root']) {
      await page.waitForSelector('#wc-go');
      await page.click('#wc-go');
      await page.waitForSelector('#task', { state: 'visible', timeout: 5000 });
      let ans;
      if (kind === 'add') ans = (await page.$$eval('#stage .column .val', els => els.map(e => e.textContent))).reduce((a, r) => a + BigInt(r), 0n).toString();
      if (kind === 'mul') { const f = await page.$$eval('#stage .column .val', els => els.map(e => e.textContent.replace(/\D/g, ''))); ans = (BigInt(f[0]) * BigInt(f[1])).toString(); }
      if (kind === 'root') ans = Math.sqrt(Number((await page.textContent('#stage .rad-body')).replace(/\D/g, ''))).toFixed(5);
      await page.fill('#sheet-input', ans);
      await page.keyboard.press('Enter');
      await page.click('#finish');
      await page.waitForSelector('.summary-big');
      await page.click('[data-act="again"]');
    }
    await page.waitForSelector('.wc-final');
    const final = (await page.textContent('.wc-final .summary-big')).trim();
    check('World Cup mode: combined score', final === '32.47', final);
    await page.screenshot({ path: path.join(SHOTS, 'world-cup-final.png'), fullPage: true });
    await page.click('[data-act="back"]');

    // v8: real addresses, page text, About, Privacy, footer, not-found page, old #links
    if (PAGES) {
      let own = 0;
      for (const p of PAGES) {
        const r = await page.request.get(BASE + p.slug);
        const raw = await r.text();
        if (r.status() === 200 && raw.includes(`<title>${escHtml(titleOf(p))}</title>`) && raw.includes(`<link rel="canonical" href="${SITE_URL}/${p.slug}">`)) own++;
      }
      check('every address has its own page file (title, canonical link)', own === PAGES.length, `${own}/${PAGES.length}`);
      const sitemap = await (await page.request.get(`${BASE}sitemap.xml`)).text();
      check('sitemap lists every page', PAGES.every(p => sitemap.includes(`<loc>${SITE_URL}/${p.slug}</loc>`)));
      check('unknown address answers 404', (await page.request.get(`${BASE}no/such/page`)).status() === 404);
      await page.goto(`${BASE}no/such/page`, { waitUntil: 'networkidle' });
      check('unknown address shows a styled "Page not found"', (await page.textContent('h1')).includes('Page not found') && (await page.evaluate(() => getComputedStyle(document.body).backgroundColor)) === 'rgb(238, 241, 243)');
      await page.goto(`${BASE}#interview-sprint`, { waitUntil: 'networkidle' });
      check('old #links move to the new address', new URL(page.url()).pathname === '/trading-interview' && (await page.locator('#start').count()) === 1, new URL(page.url()).pathname);
      await page.goto(BASE, { waitUntil: 'networkidle' });
      await page.evaluate(() => { window.__noReload = true; });
      await page.click('a.card[href="/flash-anzan"]');
      await page.waitForSelector('#start');
      check('a card opens /flash-anzan without reloading, with its own title', new URL(page.url()).pathname === '/flash-anzan' && (await page.evaluate(() => window.__noReload === true && document.title.startsWith('Flash Anzan online'))));
      check('event page ends with its short explanation', (await page.locator('.about h2').first().textContent()) === 'How it works');
      await page.goBack();
      await page.waitForSelector('.card');
      check('Back button returns home', new URL(page.url()).pathname === '/');
      await page.click('.foot-links a[href="/about"]');
      await page.waitForSelector('.prose h1');
      check('About page, with the contact address', (await page.textContent('.prose h1')) === 'About Anzan Arena' && (await page.locator('.prose a[href="mailto:hello@anzanarena.com"]').count()) === 1);
      await page.click('.foot-links a[href="/privacy"]');
      await page.waitForSelector('.prose h1');
      check('Privacy page', (await page.textContent('.prose h1')) === 'Privacy policy' && (await page.locator('.prose h2').count()) === 7);
      await page.screenshot({ path: path.join(SHOTS, 'privacy.png'), fullPage: true });
      await page.goto(addr('flash-anzan'), { waitUntil: 'networkidle' });
      await page.screenshot({ path: path.join(SHOTS, 'flash-page.png'), fullPage: true });
    }

    // theme toggle is remembered
    await page.goto(BASE);
    await page.click('#theme-toggle');
    await page.reload({ waitUntil: 'networkidle' });
    check('dark mode choice is remembered', (await page.evaluate(() => document.documentElement.dataset.theme)) === 'dark');
    await page.click('#theme-toggle');

    // v9+: every language has its own addresses (/ru/flash-anzan); site/js/languages.js lists them.
    const langsFile = path.join(ROOT, 'js', 'languages.js');
    const { LANGS = null } = fs.existsSync(langsFile) ? await import(require('url').pathToFileURL(langsFile)) : {};
    const langAddr = (lang, id) => { const slug = PAGES.find(x => x.id === id).slug; return `${BASE}${lang === 'en' ? '' : `${lang}/`}${slug}`; };
    const ENGLISH_LEFT = ['Start', 'Interview', 'events', 'Addition', 'Flash &', 'Numbers'];

    // Russian
    await page.selectOption('#lang', 'ru');
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('.card');
    if (LANGS) check('Russian: the language switch moves to /ru/', new URL(page.url()).pathname === '/ru/', page.url());
    const text = await page.evaluate(() => document.body.innerText);
    const left = ENGLISH_LEFT.filter(w => text.includes(w));
    check('Russian: no English left on the home page', left.length === 0, left.join(', '));
    await page.screenshot({ path: path.join(SHOTS, 'home-ru.png') });
    if (PAGES) {
      await page.goto(addr('privacy'), { waitUntil: 'networkidle' });
      await page.waitForSelector('.prose h1');
      if (LANGS) check('Russian: an English address moves to the saved language (/ru/privacy)', new URL(page.url()).pathname === '/ru/privacy', page.url());
      const ptext = await page.evaluate(() => document.body.innerText);
      const pleft = ['Privacy policy', 'In short', 'Children', 'Advertising', 'browser', 'About'].filter(w => ptext.includes(w));
      check('Russian: Privacy page and footer translated', pleft.length === 0, pleft.join(', '));
      await page.screenshot({ path: path.join(SHOTS, 'privacy-ru.png'), fullPage: true });
    }
    await page.selectOption('#lang', 'en');
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('.prose h1');
    if (LANGS) check('English: the language switch moves back to /privacy', new URL(page.url()).pathname === '/privacy' && (await page.evaluate(() => document.documentElement.lang)) === 'en', page.url());

    // every other language, at its own addresses
    if (LANGS && PAGES) {
      const others = Object.keys(LANGS).filter(l => l !== 'en' && l !== 'ru');
      const leftover = [];
      const wrongLang = [];
      const leaks = [];
      const missing = [];
      for (const lang of others) {
        await page.goto(langAddr(lang, 'home'), { waitUntil: 'networkidle' });
        await page.waitForSelector('.card');
        if ((await page.evaluate(() => document.documentElement.lang)) !== LANGS[lang].hreflang) wrongLang.push(lang);
        const body = await page.evaluate(() => document.body.innerText);
        const words = ENGLISH_LEFT.filter(w => body.includes(w));
        if (words.length) leftover.push(`${lang}: ${words.join('/')}`);
        // links to other pages stay in the language
        const hrefs = await page.$$eval('a.card, .foot-links a[href^="/"], a.brand', as => as.map(a => a.getAttribute('href')));
        if (hrefs.some(h => !h.startsWith(`/${lang}/`))) leaks.push(`${lang}: ${hrefs.find(h => !h.startsWith(`/${lang}/`))}`);
        await page.screenshot({ path: path.join(SHOTS, `home-${lang}.png`) });
        await page.goto(langAddr(lang, 'flash-anzan'), { waitUntil: 'networkidle' });
        await page.waitForSelector('.ev-head h1');
        await page.screenshot({ path: path.join(SHOTS, `flash-page-${lang}.png`), fullPage: true });
        const res = await page.goto(`${BASE}${lang}/no/such/page`, { waitUntil: 'networkidle' });
        await page.waitForSelector('.prose h1');
        if (res.status() !== 404 || (await page.textContent('.prose h1')) === 'Page not found') missing.push(lang);
      }
      check(`${others.length} more languages: <html lang> set from the address`, wrongLang.length === 0, wrongLang.join(', '));
      check(`${others.length} more languages: no English left on the home page`, leftover.length === 0, leftover.join('; '));
      check(`${others.length} more languages: links stay in the language`, leaks.length === 0, leaks.join('; '));
      check(`${others.length} more languages: translated not-found page with status 404`, missing.length === 0, missing.join(', '));
      // the page head lists every language version for search engines
      await page.goto(langAddr('es', 'flash-anzan'), { waitUntil: 'networkidle' });
      const alts = await page.$$eval('link[rel="alternate"][hreflang]', ls => ls.map(l => `${l.hreflang} ${new URL(l.href).pathname}`));
      check('hreflang links list every language', alts.length === Object.keys(LANGS).length + 1 && alts.includes('es /es/flash-anzan') && alts.includes('x-default /flash-anzan'), alts.join(', '));
      check('canonical link is the language\'s own address', (await page.getAttribute('link[rel="canonical"]', 'href')) === `${SITE_URL}/es/flash-anzan`);
      await page.goto(langAddr('en', 'home'), { waitUntil: 'networkidle' });
    }

    // phone width: nothing scrolls sideways (in every language)
    const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    watch(phone);
    let overflow = 0;
    const wide = [];
    for (const lang of LANGS && PAGES ? Object.keys(LANGS) : ['en']) {
      for (const id of ['home', 'flash-anzan', 'interview-sprint', ...(hasTug ? ['tug-of-war'] : []), 'world-cup', 'privacy']) {
        await phone.goto(LANGS && PAGES ? langAddr(lang, id) : addr(id), { waitUntil: 'networkidle' });
        const o = await phone.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (o > 0) wide.push(`${lang}/${id} ${o}px`);
        overflow = Math.max(overflow, o);
      }
    }
    check('phone width: no sideways scrolling', overflow === 0, wide.join(', '));

    check('no script errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  } catch (e) {
    check('test run finished', false, e.message.split('\n')[0]);
  } finally {
    await browser.close();
    server.close();
    console.log(failed ? `\n${failed} check(s) failed` : '\nall smoke checks passed');
    process.exit(failed ? 1 : 0);
  }
});
