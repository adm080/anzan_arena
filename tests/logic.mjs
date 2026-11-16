// Rule checks that need no browser: World Cup rulebook examples, the square-root tolerance,
// the number generator and formatting. Run: node tests/logic.mjs
// The site's modules expect a browser, so the few globals they touch are stubbed first.
globalThis.localStorage = { getItem: () => null, setItem() {} };
if (!globalThis.navigator) Object.defineProperty(globalThis, 'navigator', { value: { language: 'en-GB' }, configurable: true });
globalThis.document = { documentElement: {} };
globalThis.window = globalThis;
globalThis.location = { pathname: '/' }; // an English address (i18n.js reads the language from it)

const u = await import('../site/js/util.js');

let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
  if (!ok) failed++;
};

// World Cup 2024 rulebook: addition example sums to 46572444054
const sum = [4190187220, 3967093178, 8567125486, 1005683165, 3635944647, 7645865467, 3506970235, 6710259450, 2347894647, 4995420559].reduce((a, b) => a + b, 0);
check('rulebook addition example', sum === 46572444054, String(sum));

// Rulebook calendar example: 08-12-1721 is a Monday
check('rulebook calendar example', new Date(Date.UTC(1721, 11, 8)).getUTCDay() === 1);

// Square roots: right if |answer - root| <= 5e-6 (rounded last digit passes, a cut-off one may not)
let bad = 0;
for (let i = 0; i < 2000; i++) {
  const k = u.sqrtTask(6, 8);
  const exact = Math.sqrt(Number(k.n));
  if (Math.abs(Number(k.answer) - exact) > 5e-6 + 1e-9) bad++;
  if (!k.check(k.answer).ok) bad++;
  const cut = (Math.floor(exact * 1e5) / 1e5).toFixed(5);
  if (k.check(cut).ok !== (Math.abs(Number(cut) - exact) <= 5e-6)) bad++;
  if (k.check(`1${k.answer}`).ok) bad++;
}
check('square-root answers and tolerance (2000 tasks)', bad === 0, `${bad} wrong`);

// Number runs: right digit count, no repeat of the previous number, total never below zero
let seqBad = 0;
for (let i = 0; i < 3000; i++) {
  const d = 1 + (i % 4);
  const { nums, total } = u.makeSequence({ digits: d, count: 15, minus: true });
  let run = 0n;
  nums.forEach((n, j) => {
    const a = n < 0n ? -n : n;
    run += n;
    if (run < 0n) seqBad++;
    if (a.toString().length !== d) seqBad++;
    if (j && a === (nums[j - 1] < 0n ? -nums[j - 1] : nums[j - 1])) seqBad++;
  });
  if (run !== total) seqBad++;
}
check('number runs (3000 problems)', seqBad === 0, `${seqBad} problems`);

// Formatting and parsing
check('seconds format', [1.61 / 15, 0.5, 7.5, 15].map(x => u.fmtSec(x)).join('|') === '0.107 s|0.50 s|7.50 s|15.0 s');
check('answer parsing', u.parseIntInput('1 234') === 1234n && u.parseIntInput('−56') === -56n && u.parseIntInput('12a') === null);
check('thousands grouping', u.fmtBig(46572444054n) === '46,572,444,054');

console.log(failed ? `\n${failed} check(s) failed` : '\nall logic checks passed');
process.exit(failed ? 1 : 0);
