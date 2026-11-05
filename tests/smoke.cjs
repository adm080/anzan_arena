// Browser smoke test: serves site/ itself, then plays through the main features in Chromium.
// Run: node tests/smoke.cjs            (Playwright and Chromium are preinstalled in Claude cloud
//      node tests/smoke.cjs archive/v6  sessions; elsewhere: npm i -D playwright && npx playwright install chromium)
// Screenshots go to tests/screenshots/ (git-ignored). Exit code 1 if any check fails.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..', process.argv[2] || 'site');
const SHOTS = path.join(__dirname, 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain' };

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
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
  const browser = await chromium.launch();
  const errors = [];
  const watch = page => {
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => {
      if (m.type() !== 'error') return;
      const url = m.location()?.url || '';
      if (/fonts\.(googleapis|gstatic)\.com/.test(url)) return; // offline fonts are not a site error
      errors.push(m.text());
    });
  };
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: 'dark', locale: 'en-GB' });
    const page = await ctx.newPage();
    watch(page);

    // home, first visit
    await page.goto(BASE, { waitUntil: 'networkidle' });
    check('home: 9 event cards and the World Cup banner', (await page.locator('.card').count()) === 9 && (await page.locator('.wc-banner').count()) === 1);
    check('light mode on a first visit, even on a dark device', (await page.evaluate(() => document.documentElement.dataset.theme)) === 'light');
    await page.screenshot({ path: path.join(SHOTS, 'home.png') });

    // every event page opens
    const ids = ['flash-anzan', 'listening-anzan', 'visual-anzan', 'mcwc-addition', 'mcwc-multiplication', 'square-roots', 'calendar-dates', 'exact-division', 'interview-sprint', 'world-cup'];
    let opened = 0;
    for (const id of ids) {
      await page.goto(BASE + '#' + id);
      await page.waitForSelector('#start', { timeout: 5000 }).then(() => opened++).catch(() => {});
    }
    check('every event page opens', opened === ids.length, `${opened}/${ids.length}`);

    // flash anzan: owner's defaults, then two right answers and a wrong one -> streak 1, 2, ended
    await page.goto(BASE + '#flash-anzan');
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
    await page.goto(BASE + '#mcwc-addition');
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
    await page.goto(BASE + '#calendar-dates');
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
    await page.goto(BASE + '#interview-sprint');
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

    // World Cup mode, short: one right answer in each round -> 32.47 points
    await page.goto(BASE + '#world-cup');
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

    // theme toggle is remembered
    await page.goto(BASE);
    await page.click('#theme-toggle');
    await page.reload({ waitUntil: 'networkidle' });
    check('dark mode choice is remembered', (await page.evaluate(() => document.documentElement.dataset.theme)) === 'dark');
    await page.click('#theme-toggle');

    // Russian
    await page.selectOption('#lang', 'ru');
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('.card');
    const text = await page.evaluate(() => document.body.innerText);
    const left = ['Start', 'Interview', 'events', 'Addition', 'Flash &', 'Numbers'].filter(w => text.includes(w));
    check('Russian: no English left on the home page', left.length === 0, left.join(', '));
    await page.screenshot({ path: path.join(SHOTS, 'home-ru.png') });
    await page.selectOption('#lang', 'en');
    await page.waitForLoadState('networkidle');

    // phone width: nothing scrolls sideways
    const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    watch(phone);
    let overflow = 0;
    for (const hash of ['', '#flash-anzan', '#interview-sprint', '#world-cup']) {
      await phone.goto(BASE + hash, { waitUntil: 'networkidle' });
      overflow = Math.max(overflow, await phone.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth));
    }
    check('phone width: no sideways scrolling', overflow === 0, `${overflow}px`);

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
