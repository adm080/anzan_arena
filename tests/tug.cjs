// Browser coverage for two players sharing a question, keyboard and touch input, and match endings.
const path = require('node:path');

const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('anzan-arena/v1')));
const matches = async page => (await saved(page)).sessions?.['tug-of-war'] || [];
const scores = page => page.locator('.tug-score').allTextContents();
const ribbonX = page => page.locator('#tug-scene .tug-ribbon').evaluate(el => el.transform.baseVal.getItem(0).matrix.e);

async function fixedOperands(page, op, a, b) {
  await page.locator('#advanced').evaluate(el => { el.open = true; });
  for (const key of ['add', 'sub', 'mul', 'div']) {
    await page.locator(`.op-check input[data-op="${key}"]`).setChecked(key === op);
  }
  for (const [i, value] of [a, b].entries()) {
    for (const bound of ['Lo', 'Hi']) {
      const input = page.locator(`.rng[data-k="${op}${bound}${i + 1}"]`);
      await input.fill(String(value));
      await input.blur();
    }
  }
}

async function playTug({ browser, base, shots, watch, check }) {
  const ctx = await browser.newContext({ viewport: { width: 1240, height: 800 }, locale: 'en-US' });
  try {
    const p = await ctx.newPage();
    watch(p);
    await p.goto(base);
    await p.locator('.card[href="/tug-of-war"]').click();
    await p.locator('.players input[data-k="p1"]').fill('Blue <A>');
    await p.locator('.players input[data-k="p2"]').fill('Gold & Co');
    await p.locator('.seg-btn[data-v="3"]').click();
    await p.locator('.seg-btn[data-v="0"]').click();
    await fixedOperands(p, 'add', 6, 6);
    await p.locator('#start').click();
    await p.keyboard.press('Escape');
    check('tug: cancelling the countdown leaves no match', !(await matches(p)).length && await p.locator('#stage').isHidden());
    await p.locator('#start').click();
    await p.locator('#tug-q').waitFor();
    const center = await ribbonX(p);
    for (const key of ['Digit1', 'Numpad9', 'NumpadDecimal', 'Numpad1', 'Digit0']) await p.keyboard.press(key);
    check('tug: a left miss preserves the right player’s partial answer', await p.locator('#tug-box-0.is-bad').count() === 1 && await p.locator('#tug-box-1').textContent() === '1');
    await p.keyboard.press('Numpad2');
    await p.keyboard.press('Digit2');
    await p.waitForFunction(() => document.querySelector('#tug-scene .tug-ribbon').transform.baseVal.getItem(0).matrix.e > 451);
    check('tug: first correct answer scores once and pulls the ribbon right', (await scores(p)).join(':') === '0:1' && await ribbonX(p) > center);
    await p.screenshot({ path: path.join(shots, 'tug-pull.png') });

    for (let i = 0; i < 4; i++) {
      await p.locator('.tug-box.is-ok').waitFor({ state: 'hidden' });
      if (i === 0) {
        for (const k of ['1', 'clr', '1', 'del', '1']) await p.locator(`.tug-pad.p1 [data-k="${k}"]`).click();
        await p.keyboard.press('Numpad1');
        // Both final digits arrive in the same task, with no rendering or timer between them.
        await p.evaluate(() => {
          for (const code of ['Digit2', 'Numpad2']) document.dispatchEvent(new KeyboardEvent('keydown', { key: '2', code, bubbles: true }));
        });
        check('tug: two correct answers to one question award exactly one point', (await scores(p)).join(':') === '1:1');
      } else {
        await p.keyboard.press('Digit1');
        await p.keyboard.press('Digit2');
      }
    }
    await p.locator('.tug-winner').waitFor();
    const [won] = await matches(p);
    check('tug: a three-point lead wins, including custom names and an untimed round', won.a === 4 && won.b === 1 && won.win === 0 && won.seconds === 0 && (await p.locator('.tug-winner').textContent()) === 'Blue <A> wins!');
    check('tug: the losing figure lands in the mud at the left flag', await ribbonX(p) < center - 120 && await p.locator('#tug-scene [data-r="1splat"]').getAttribute('opacity') === '1');
    await p.screenshot({ path: path.join(shots, 'tug-win.png') });
    await p.locator('[data-act="again"]').click();
    await p.locator('#tug-q').waitFor();
    check('tug: rematch starts level, at the center', (await scores(p)).join(':') === '0:0' && await ribbonX(p) === center);
    await p.keyboard.press('Numpad1');
    await p.keyboard.press('Numpad2');
    await p.keyboard.press('Escape');
    await p.locator('.tug-winner').waitFor();
    check('tug: stopping with a lead records no winner', await p.locator('.tug-winner').textContent() === 'Match stopped' && (await matches(p))[0].quit);
    await p.locator('[data-act="settings"]').click();
    check('tug: match history, win totals and answer streak are saved', await p.locator('.stat-value').textContent() === '1 : 0' && (await matches(p)).length === 2 && (await saved(p)).astreak.count === 6);
    await p.locator('#start').click();
    await p.goBack();
    await p.locator('.card').first().waitFor();
    check('tug: browser Back closes the active stage', await p.locator('#stage').isHidden());
  } finally {
    await ctx.close();
  }

  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', locale: 'ru' });
  try {
    const p = await mobile.newPage();
    watch(p);
    await p.goto(base + 'ru/tug-of-war');
    await p.locator('#theme-toggle').click();
    await p.locator('.seg-btn[data-v="60"]').click();
    await fixedOperands(p, 'mul', 9999, 9999);
    await p.clock.install();
    await p.locator('#start').tap();
    await p.locator('#tug-q').waitFor();
    const center = await ribbonX(p);
    const answer = String(9999 * 9999);
    // One two-finger gesture starts two independent entries.
    const touchPoints = [];
    for (const [id, side] of ['p1', 'p2'].entries()) {
      const b = await p.locator(`.tug-pad.${side} [data-k="9"]`).boundingBox();
      touchPoints.push({ id, x: b.x + b.width / 2, y: b.y + b.height / 2 });
    }
    const input = await mobile.newCDPSession(p);
    await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints });
    await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await input.detach();
    check('tug: both touch keypads keep their own digits', (await p.locator('.tug-box').allTextContents()).join(':') === '9:9');
    for (const digit of answer.slice(1)) await p.locator(`.tug-pad.p2 [data-k="${digit}"]`).tap();
    const pulled = await ribbonX(p);
    check('tug: eight-digit product on touch, reduced motion jumps one step', (await scores(p)).join(':') === '0:1' && Math.abs(pulled - center - 136 / 5) < 0.1 && await p.locator('.tug-fx > *').count() === 0);
    for (const [width, height] of [[390, 844], [740, 360]]) {
      await p.setViewportSize({ width, height });
      await p.waitForFunction(w => matchMedia(`(width: ${w}px)`).matches, width);
      const fits = await p.locator('#stage').evaluate(el => {
        const pads = [...el.querySelectorAll('.tug-pad')].map(pad => pad.getBoundingClientRect());
        return el.scrollWidth <= el.clientWidth && pads.every(r => r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight);
      });
      check(`tug: both keypads fit ${width}×${height}`, fits);
      await p.screenshot({ path: path.join(shots, `tug-dark-${width}.png`) });
    }
    await p.clock.fastForward(61_000);
    await p.locator('.tug-winner').waitFor();
    const [timed] = await matches(p);
    check('tug: time expires at the actual ribbon position, with a localized win', timed.win === 1 && timed.used === 60 && (await ribbonX(p)) === pulled && await p.locator('.tug-winner').textContent() === 'Игрок 2 побеждает!');
    await p.locator('[data-act="again"]').tap();
    await p.locator('#tug-q').waitFor();
    await p.clock.fastForward(61_000);
    await p.locator('.tug-winner').waitFor();
    check('tug: time expiry at center is a draw', await p.locator('.tug-winner').textContent() === 'Ничья' && (await matches(p))[0].win === -1);

    // A busy or background tab can miss its timer tick. A late last digit must still lose the race.
    await p.evaluate(() => {
      const interval = window.setInterval.bind(window);
      window.setInterval = (fn, delay, ...args) => interval(fn, delay === 100 ? 65_000 : delay, ...args);
    });
    await p.locator('[data-act="again"]').tap();
    await p.locator('#tug-q').waitFor();
    for (const digit of answer.slice(0, -1)) await p.keyboard.press('Digit' + digit);
    await p.clock.fastForward(60_001);
    await p.keyboard.press('Digit' + answer.at(-1));
    await p.locator('.tug-winner').waitFor();
    check('tug: an overdue answer cannot beat a delayed timer tick', (await scores(p)).join(':') === '0:0' && await p.locator('#tug-clock').textContent() === '0:00');
  } finally {
    await mobile.close();
  }
}

module.exports = { playTug };
