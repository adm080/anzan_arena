// Every address of the site, with its search title, description and the short text shown at the
// bottom of the page. Plain data, so tools/build-pages.mjs can read it in Node to write one HTML
// file per address (site/<slug>.html) and the sitemap.
// The local t() only marks text for translation (tools/check-i18n.mjs finds it); main.js
// translates it with the real t() when it renders.
const t = text => text;

export const SITE_URL = 'https://anzanarena.com';
export const CONTACT = 'hello@anzanarena.com';
/** Shown under the page text to visitors whose browser has JavaScript off. */
export const NEEDS_JS = t('Anzan Arena needs JavaScript.');

/* Section headings shared by several pages. */
const HOW = t('How it works');
const SCORING = t('Scoring');
const REF = t('For reference');

export const PAGES = [
  {
    id: 'home',
    slug: '',
    title: t('Anzan Arena: flash anzan and mental calculation practice'),
    description: t('Free mental arithmetic practice in contest formats: flash anzan, listening and visual anzan, the Mental Calculation World Cup events, and a timed sprint for trading interviews.'),
    sections: [
      { h: t('Mental arithmetic practice in contest formats'), p: [
        t('Anzan Arena is free practice for mental arithmetic. Every event follows the format of a real contest: the digit counts, the timing and the scoring.'),
        t('Flash anzan, listening anzan and visual anzan come from abacus (soroban) training. The World Cup events use the rules of the Mental Calculation World Cup, and the interview sprint drills the fast arithmetic tests used in trading-firm interviews.'),
        t('No account is needed. Your settings, results and streak are saved in your browser.'),
      ] },
    ],
  },
  {
    id: 'flash-anzan',
    slug: 'flash-anzan',
    title: t('Flash Anzan online: flash mental arithmetic practice'),
    description: t('Practise flash anzan online: numbers flash one after another and you add them up. Choose 1 to 6 digits, up to 60 numbers and the time per number, down to record pace.'),
    sections: [
      { h: HOW, p: [
        t('Numbers appear one at a time in the same spot. When the last one is gone, type the total. You choose the digits (1 to 6), how many numbers (2 to 60) and how long each number stays on screen.'),
        t('Flash anzan comes from Japanese abacus (soroban) training: experienced students picture the beads moving instead of counting. Speed is always shown per number, as in contests.'),
      ] },
      { h: t('Modes'), p: [
        t('Practice gives you one problem after another. Series counts your right answers over a set number of problems. Speed ladder makes each problem 10% faster after a right answer and ends at the first mistake.'),
      ] },
      { h: REF, p: [
        t('Record holders have added 15 three-digit numbers shown for 0.107 seconds each. Advanced settings has record modes so you can see that pace. Results here are practice only, not official records.'),
      ] },
    ],
  },
  {
    id: 'listening-anzan',
    slug: 'listening-anzan',
    title: t('Listening Anzan: mental arithmetic with numbers read aloud'),
    description: t('Practise listening anzan online: your device reads numbers aloud, with "minus" before a subtraction, and you give the total. Set the digits, the count and the reading speed.'),
    sections: [
      { h: HOW, p: [
        t('Your device reads the numbers aloud, one after another, and says "minus" before a number to subtract. When it finishes, type the total.'),
        t('This is the listening round of abacus contests such as UCMAS, known in Japan as yomiage anzan. You choose the digits, how many numbers, the reading speed and the pause between numbers.'),
      ] },
      { h: t('Good to know'), p: [
        t('The voice comes from your device, so it depends on your browser and system. Chrome, Edge and Safari have the most voices. The voice follows the language of the site.'),
      ] },
    ],
  },
  {
    id: 'visual-anzan',
    slug: 'visual-anzan',
    title: t('Visual Anzan: add columns of numbers in your head'),
    description: t('Practise visual anzan: columns of numbers with plus and minus, added in your head against the clock, in the format of the visual round of abacus contests.'),
    sections: [
      { h: HOW, p: [
        t('Each task is a column of numbers, some added and some subtracted. Work out the total in your head and type it. A round lasts 8 minutes, and your score is the number of right answers.'),
        t('The format follows the visual round of abacus contests such as UCMAS, where students face 200 problems in 8 minutes.'),
      ] },
    ],
  },
  {
    id: 'mcwc-addition',
    slug: 'addition',
    title: t('Mental addition: ten 10-digit numbers, World Cup rules'),
    description: t('Practise the addition event of the Mental Calculation World Cup: add ten 10-digit numbers in your head. 7 minutes, +1 for a right answer, −1 for a wrong one.'),
    sections: [
      { h: HOW, p: [
        t('Each task is ten 10-digit numbers in a column. Add them in your head and write only the total. You have 7 minutes.'),
      ] },
      { h: SCORING, p: [
        t('As in the 2024 World Cup rules: one point for each right answer, one point off for each wrong answer, and the score never goes below zero.'),
      ] },
      { h: REF, p: [
        t('The winning addition score at the 2024 Mental Calculation World Cup was 29 points.'),
      ] },
    ],
  },
  {
    id: 'mcwc-multiplication',
    slug: 'multiplication',
    title: t('Mental multiplication: 8-digit by 8-digit, World Cup rules'),
    description: t('Practise the multiplication event of the Mental Calculation World Cup: multiply two 8-digit numbers in your head and write the full product. 10 minutes, +1 right, −1 wrong.'),
    sections: [
      { h: HOW, p: [
        t('Each task is two 8-digit numbers. Multiply them in your head and write the full product. You have 10 minutes.'),
        t('The numbers stand one above the other, as on the World Cup sheet. You can put them in one row in the settings.'),
      ] },
      { h: SCORING, p: [
        t('As in the 2024 World Cup rules: one point for each right answer, one point off for each wrong answer, and the score never goes below zero.'),
      ] },
      { h: REF, p: [
        t('The winning multiplication score at the 2024 Mental Calculation World Cup was 25 points.'),
      ] },
    ],
  },
  {
    id: 'square-roots',
    slug: 'square-roots',
    title: t('Mental square roots to 8 significant digits, World Cup rules'),
    description: t('Practise the square root event of the Mental Calculation World Cup: the square root of a 6-digit number to 8 significant digits, in your head, in 10 minutes.'),
    sections: [
      { h: HOW, p: [
        t('Each task is a 6-digit number. Work out its square root in your head to 8 significant digits and write it down. You have 10 minutes.'),
      ] },
      { h: SCORING, p: [
        t('An answer counts as right if it is within 0.000005 of the true root, as in the 2024 rules. You get one point for each right answer and lose one for each wrong answer, never going below zero.'),
      ] },
      { h: REF, p: [
        t('The winning square root score at the 2024 Mental Calculation World Cup was 82 points.'),
      ] },
    ],
  },
  {
    id: 'calendar-dates',
    slug: 'calendar-dates',
    title: t('Calendar calculation: the weekday of any date, World Cup rules'),
    description: t('Practise calendar calculation: name the weekday of dates from 1600 to 2100 in one minute, scored as in the Mental Calculation World Cup.'),
    sections: [
      { h: HOW, p: [
        t('A date appears, written like 08-12-1721 (day, month, year). Name its weekday as fast as you can: keys 1 to 7 stand for Monday to Sunday. The round lasts one minute.'),
      ] },
      { h: SCORING, p: [
        t('Dates run from 1600 to 2100. Your score is the number of right answers before your second mistake, as in the World Cup rules.'),
      ] },
      { h: REF, p: [
        t('The winning calendar score at the 2024 Mental Calculation World Cup was 100.'),
      ] },
    ],
  },
  {
    id: 'exact-division',
    slug: 'exact-division',
    title: t('Mental division: 10-digit by 5-digit, Memoriad format'),
    description: t('Practise exact division in the Memoriad format: divide a 10-digit number by a 5-digit number in your head. Every answer is a whole 5-digit number.'),
    sections: [
      { h: HOW, p: [
        t('Each task divides a 10-digit number by a 5-digit number, and the answer is always a whole 5-digit number. Work it out in your head and write the result.'),
        t('The format comes from the Memoriad mental calculation events. The time limit and the +1/−1 scoring here are practice defaults, not contest rules.'),
      ] },
    ],
  },
  {
    id: 'interview-sprint',
    slug: 'trading-interview',
    title: t('Mental math for trading interviews: timed arithmetic practice'),
    description: t('Practise the timed mental math tests of trading-firm interviews: fast addition, subtraction, multiplication and division against the clock, with the Zetamac default settings.'),
    sections: [
      { h: HOW, p: [
        t('Problems appear one at a time: addition, subtraction, multiplication and division. Type the answer, and the next problem appears as soon as it is right, with no Enter key. A round lasts 2 minutes.'),
        t('Many trading firms test candidates on fast arithmetic, often reported as 80 questions in 8 minutes. Short daily sprints build the speed these tests need.'),
      ] },
      { h: t('Settings'), p: [
        t('The default ranges match the Zetamac Arithmetic Game, a free tool many candidates practise with: addition of numbers from 2 to 100, multiplication of 2–12 by 2–100, and subtraction and division as their reverse. Every range and the length of the round can be changed.'),
      ] },
    ],
  },
  {
    id: 'tug-of-war',
    slug: 'tug-of-war',
    title: t('Math tug of war: a two-player mental math game'),
    description: t('A mental math race for two on one screen: both players get the same problem, and the first right answer pulls the rope one step. Pull the ribbon to your flag to win.'),
    sections: [
      { h: HOW, p: [
        t('Both players see the same problem. Whoever types the right answer first pulls the rope one step toward their side; a wrong answer only clears your box. Pull the ribbon to your flag to win, or have it on your side when the time runs out.'),
        t('Play on one device. On a tablet or phone, each player taps their own keypad. On a computer, the left player types on the number row and the right player on the number pad.'),
      ] },
      { h: t('Settings'), p: [
        t('The problems are the same as in the interview sprint: addition, subtraction, multiplication and division, with ranges you can change. The steps to win and the time limit are practice defaults, not contest rules.'),
      ] },
    ],
  },
  {
    id: 'world-cup',
    slug: 'world-cup',
    title: t('Mental Calculation World Cup practice: four events, one score'),
    description: t('Take the four standard events of the Mental Calculation World Cup in a row (calendar, addition, multiplication, square roots) and get a combined score against the 2024 medallists.'),
    sections: [
      { h: HOW, p: [
        t('World Cup mode runs the four standard events in the order of the rulebook: calendar dates (1 minute), addition (7 minutes), multiplication (10 minutes) and square roots (10 minutes). The short version keeps the calendar minute and gives 2, 3 and 3 minutes to the others.'),
        t('Rounds start with the rulebook call "Neurons: on the ready, go!" and give sound signals with 5 minutes, 1 minute and 10 seconds left.'),
      ] },
      { h: SCORING, p: [
        t('Each event scores 100 × your score ÷ the winning score at the 2024 World Cup, so the best possible total is 400. The final screen shows where you would have finished against the 2024 medallists.'),
      ] },
    ],
  },
  {
    id: 'about',
    slug: 'about',
    kind: 'text',
    title: t('About Anzan Arena'),
    description: t('Anzan Arena is free mental arithmetic practice in contest formats: flash anzan, the Mental Calculation World Cup events and timed interview drills.'),
    sections: [
      { p: [
        t('Anzan Arena is a free website for practising mental arithmetic in the formats of real contests. It is for abacus (soroban) students and their teachers, for mental calculation competitors, and for anyone preparing for a numerical test in a job interview.'),
      ] },
      { h: t('Rules and sources'), p: [
        t('Each event follows published rules: the 2024 rulebook of the Mental Calculation World Cup, the Memoriad events, abacus contests such as UCMAS and the All Japan Soroban Championship, and the official flash anzan records. Where a setting is only a practice default, the page says so.'),
      ] },
      { h: t('Practice only'), p: [
        t('Results are for practice and are saved only in your browser. They are not official records. Anzan Arena is independent and is not connected with any contest, organiser or abacus school.'),
      ] },
      { h: t('Contact'), p: [
        t('Questions, ideas, or a rule that looks wrong? Write to {email}.'),
      ] },
    ],
  },
  {
    id: 'privacy',
    slug: 'privacy',
    kind: 'text',
    title: t('Privacy policy'),
    description: t('How Anzan Arena handles your data: no accounts, no cookies of our own, and your settings and results stay in your browser.'),
    updated: t('Last updated: 5 November 2026'),
    sections: [
      { h: t('In short'), p: [
        t('Anzan Arena has no accounts and never asks for your name or email address. Your settings, results and streak stay in your own browser.'),
      ] },
      { h: t('What is saved on your device'), p: [
        t('Your settings, results, streak, theme and language are saved in your browser (local storage) so they are there next time. They are not sent to us. To delete them, clear the stored data for this site in your browser settings.'),
      ] },
      { h: t('Cookies'), p: [
        t('Anzan Arena does not set cookies. Our host, Cloudflare, may set a strictly necessary cookie to protect the site from automated attacks.'),
      ] },
      { h: t('Services we use'), p: [
        t('Cloudflare hosts the site. Like any web server, it receives your IP address and basic details of each request, such as your browser type, to deliver pages and block attacks. See the {cloudflare}.'),
        t('Google Fonts provides the fonts. Your browser loads them from Google, which receives your IP address. See the {google}.'),
        t('To count visits, we may use Cloudflare Web Analytics. It does not use cookies and does not follow you across other websites.'),
        t('Listening Anzan uses the speech voices of your device. Some voices are online voices provided by your browser maker, which then receives the numbers being read.'),
      ] },
      { h: t('Children'), p: [
        t('Anzan Arena does not collect personal information from anyone, including children.'),
      ] },
      { h: t('Advertising'), p: [
        t('There are no ads on Anzan Arena. If we add advertising, we will update this page before any ads appear, including which companies are involved and the choices you have.'),
      ] },
      { h: t('Changes and contact'), p: [
        t('If this policy changes, the date above changes too. Questions: {email}.'),
      ] },
    ],
  },
];

/** Links that can appear inside the texts as {name}. Labels are translated by main.js. */
export const LINKS = {
  email: { href: `mailto:${CONTACT}`, label: CONTACT },
  cloudflare: { href: 'https://www.cloudflare.com/privacypolicy/', label: t('Cloudflare privacy policy') },
  google: { href: 'https://policies.google.com/privacy', label: t('Google privacy policy') },
};

export const pageById = id => PAGES.find(p => p.id === id);
export const pageBySlug = slug => PAGES.find(p => p.slug === slug);

/** The page title: the home page's stands alone, every other page adds the site name. */
export const titleOf = (page, tr = text => text) => (page.id === 'home' ? tr(page.title) : `${tr(page.title)} · Anzan Arena`);
