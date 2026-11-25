# Anzan Arena: project log (start here)

A mental arithmetic training website in the formats of official contests.
"Anzan Arena" is a working name. This log is the hand-over for any future session:
read it first, then add a new version row when something ships.

## Versions

The **latest** link always shows the newest version. Each version also has a
**frozen** link that never changes, so we can go back to it.

| Version | Date | What changed | Frozen copy |
|---|---|---|---|
| v1 | 5 Nov 2026 | First build: 9 events, flash anzan with pick sound and fading numbers. Text-heavy. | https://claude.ai/artifact/5cGqwXfoJxLSgpGe15h7sJ |
| v2 | 5 Nov 2026 | Visual redesign after feedback ("too detailed, I got lost"): picture cards, live previews, level tiles, settings hidden under Customize, results chart. Added answer streaks and a daily streak with animations. | https://claude.ai/artifact/CvMeuHt7jiQSRQtmckV3zH |
| v3 | 5 Nov 2026 | World Cup mode (4 events in a row, scored against the 2024 medallists). From the owner's comments on v2: no total time anywhere, speed −/+ in 0.1 s steps, plain 1–6 digit selector, Advanced settings (look, sound, colour, digit size, font). Answer screen shows the numbers as a column. | https://claude.ai/artifact/6rPq8BNHZMCDjuF4NFz5rw |
| v4 | 5 Nov 2026 | Interview sprint rebuilt on Zetamac's settings. Streak = right answers in a row (top bar, every event). Light/dark toggle. Language switch (English, Russian). From comments on v3: controls beside the preview, Digits/Numbers styled like Speed, levels removed, world-record modes in Advanced settings, Wood sound first, preview no longer jumps the page. | https://claude.ai/artifact/XSacSgbvsdqhcF7sSMdeo7 |
| v5 | 5 Nov 2026 | Fix: the flash screens (home hero, card pictures, preview, full-screen run) were always black; they now follow light/dark mode. New Colour "Auto" (default, follows the theme) and "Paper" (light). | https://claude.ai/artifact/46JiMSuMYfHb7YwPVZE76b |
| v6 (test) | 5 Nov 2026 | From comments on v5: test version where Flash Anzan uses graph-paper grid lines like the World Cup cards (card picture, home hero, preview, full-screen run; new Colour "Grid", the default for now). Square-root sign redrawn so the tick joins the bar over the number. | https://claude.ai/artifact/3R1Z97X7Nf1EB4fcfznWkP |
| v7 | 5 Nov 2026 | Flash Anzan defaults: 1 digit, 10 numbers, 0.8 s, series of 5. Multiplication and Exact division get a Layout setting (one above another, the default as on the World Cup sheet, or one row). Lines under the numbers on the World Cup cards (and in tasks) are blue like the root sign. Light mode on a first visit. | https://claude.ai/artifact/UWZWqFFMdMUFQXb4WNYnNM |
| v8 | 5 Nov 2026 | Real pages for search engines: every event, About and Privacy has its own address (anzanarena.com/flash-anzan, /trading-interview, /about, /privacy) with its own title and description, a short explanation at the bottom of each page, a site footer (About · Privacy · Contact), a not-found page and a sitemap. Old #links still work. All new text in Russian too. | https://claude.ai/artifact/Ry7J7AxnmPpqGbGP81kAJV |
| v9 | 16 Nov 2026 | Seven more languages: Spanish, Portuguese (Brazil), Turkish, Indonesian, Vietnamese, Japanese and Simplified Chinese, written to read naturally, with each field's own terms (e.g. 3桁15口 in Japanese). Every language has its own addresses (anzanarena.com/es/flash-anzan, /ja/, …) with translated titles and descriptions and hreflang links, so search engines show people their own language. Russian moved to /ru/ too. | https://claude.ai/artifact/SnkuMkUFknb4ghZJxn8qRi |
| v10 (local review) | 24 Nov 2026 | Tug of war on one device. Both players solve the same arithmetic problem and the first correct answer pulls the rope. | [Review notes and draft snapshot](MULTIPLAYER_REVIEW.md) |

Latest published artifact: https://claude.ai/artifact/7brWJvFZJDuaQ7FNvppPKd
Live website: https://anzanarena.com (from https://github.com/adm080/anzan_arena)

## How to pick this up in a new session

- Every artifact link holds the complete source: `index.html`, `css/style.css`,
  `js/*.js`, `PLAN.md`, `README.md`. In Claude Code, read the files with the Artifact
  tool (`action: "read"`, the link as `url`, a file as `path`, e.g. `js/main.js`), or
  list them with `action: "list"`, `scope: "files"`.
- The published artifact `index.html` has no `<!doctype>`/`<html>`/`<head>`/`<body>` wrapper
  (the artifact host adds one). The web copy in `site/index.html` is already a full document
  (see decision 14); when you carry over changes from an artifact, edit the body there.
- Run locally: `python3 -m http.server 8000` in the folder, open http://localhost:8000.
- Code: https://github.com/adm080/anzan_arena (private, connected 5 Nov 2026). The live site
  is `site/`; every earlier version's code is in `archive/v1` … `archive/v6` (see
  `archive/README.md`). Release tags (v7, v8, …) are made by the owner on GitHub.
- `CLAUDE.md` holds the owner's standing rules and the shipping checklist; run
  `node tools/check-i18n.mjs`, `node tests/logic.mjs` and `node tests/smoke.cjs` before
  calling a change done.

## Decisions and feedback, in order

1. **4 Nov 2026 research** (Drive: "Web game business research", "Web game ad revenue
   and running costs"): mental arithmetic only pays as a practice tool for
   trading-interview candidates with a paid tier; children's traffic earns little from ads.
   Hosting: Cloudflare Pages, about $11 a year for the domain.
2. **5 Nov, request:** a site like mental arithmetic contests (e.g. 30 two-digit numbers
   at 0.5 s each), with interval, digit count and number count settings, several
   disciplines from official contests, a "pick" sound per number and fadeable numbers.
   Built as v1.
3. **5 Nov, feedback on v1:** too detailed, got lost. Use less text and many more visuals.
   Built as v2.
4. **5 Nov:** the owner likes the World Cup idea. Keep it prominent and build on it.
5. **5 Nov:** add a streak count with an appealing animation. Done in v2 (below).
6. **5 Nov, comments on v2** (left on the frozen v2 page): remove all mentions of total time and the each/total boxes; speed needs −/+ buttons with 0.1 s steps like v1; put look, sound, colour, digit size and font in an "Advanced settings" subsection; the digit picker with sample numbers (7, 47, 347…) looked childish. All done in v3.
7. **5 Nov:** build World Cup mode; show the numbers on the answer screen as a column. Done in v3.
8. **5 Nov, comments on v3:** the page lagged and jumped when the preview's run finished; make Wood the first sound; remove "Customize" and put Digits, Numbers, Speed, Subtraction, Mode to the right of the preview, with Digits and Numbers styled like Speed; remove the level tiles and put several world-record modes in Advanced settings. All done in v4.
9. **5 Nov:** take the interview section from Zetamac; count the streak per right answer (5 right = 5); add light/dark mode; add a language switch. Done in v4.
10. **5 Nov, idea for later (owner):** to make the site more attractive, add a **ranking system, like levels in a game**. Not built yet; see Next ideas #1.
11. **5 Nov, bug report:** in light mode the flash anzan screen and the home page hero stayed black. Fixed in v5: the stage colours are theme tokens (light: #F8FAFB background, dark ink; dark: #05070A, warm ink). Colour "Auto" follows the theme and replaced the old default "warm" once for existing settings; explicit colours (warm, white, green, amber, board, paper) still win.

12. **5 Nov, comments on v5:** (a) for Flash Anzan, make a test version where the background is grid lines as in World Cup mode; (b) fix the square-root symbol's appearance. Done in v6: Colour "Grid" (graph paper in the theme's colours) is the default in this test, on the card picture, home hero, preview and full-screen run; Advanced settings → Colour → Auto returns to the plain screen. The root sign is now an SVG tick joined to the bar over the number (`radical()` in js/disciplines.js). **Open question for the owner:** keep Grid as the default, or go back to Auto?
13. **5 Nov:** Flash Anzan defaults = 1 digit, 10 numbers, 0.8 s, Series of 5 (applied once to existing settings too). Multiplication and division: layout choice, one above another (default, as printed in the World Cup rulebook) or one row. Blue lines under numbers on the World Cup cards, as on the root sign. Light mode is the default on a first visit (inline script in index.html head, then main.js); the moon/sun button choice is remembered. Done in v7.
14. **5 Nov: v7 prepared for the web.** The code now lives in a folder (`site/` = what gets uploaded;
    `PLAN.md` and `README.md` sit beside it and are not published). `index.html` is a full HTML
    document again, with a favicon, an app icon, a link-preview image (`og-image.png`), `robots.txt`
    and `_headers`. Tested in Chromium: all 9 events and World Cup mode load, a flash run
    works start to finish, light/dark and Russian work, and nothing scrolls sideways at phone width.
    No console errors. Domain check on 5 Nov: `anzanarena.com` and `anzanarena.app` were unregistered.
    Pushed to GitHub (adm080/anzan_arena, branch main). The v7 tag is made on GitHub
    (Releases → Draft a new release); Claude cloud sessions cannot push tags. Deploy steps are in README.md.
    **Live on 5 Nov 2026** at https://anzan-arena.munash2006.workers.dev (Cloudflare Workers,
    static assets from `site/` via `wrangler.jsonc`; every push to `main` redeploys).
    **Domain:** anzanarena.com registered 5 Nov 2026 at Cloudflare Registrar (renews 5 Nov 2027,
    owner details redacted in WHOIS). Link-preview tags and canonical link point to it.
    anzanarena.com is attached to the Worker (live 5 Nov 2026); the workers.dev address is switched off
    (`workers_dev: false`); www.anzanarena.com redirects to anzanarena.com (DNS `www` AAAA 100::
    proxied + the "Redirect from WWW to root" rule) and "Always Use HTTPS" is on.
    **Not done yet:** v7 release tag on GitHub.
15. **5 Nov: everything saved in GitHub.** Added to the repo: `archive/v1` … `archive/v6` (the
    complete code of every earlier version, previously only in frozen artifacts and a temporary
    session folder), `tests/logic.mjs` (rulebook examples, square-root tolerance, number
    generator) and `tests/smoke.cjs` (serves `site/` and plays every feature in Chromium: flash
    streak, World Cup scoring, calendar scoring, sprint, World Cup mode = 32.47 for one right
    answer per round, theme, Russian, phone width), `tools/check-i18n.mjs` (every string has
    Russian), `tools/make-artifact.mjs` (artifact preview build), and `CLAUDE.md` (standing rules
    and checklist for future sessions). All checks pass on v7. Made on branch
    `claude/save-history-and-tests` and merged into `main` on 5 Nov; `site/` is unchanged by it.

16. **5 Nov: growth and money plan** (owner asked how the site becomes popular, and about ads).
    Be found: a real address per page, Google Search Console and Bing Webmaster Tools with the
    sitemap, Cloudflare Web Analytics. Reasons to share and return: daily challenge with a shareable
    result (idea 4), an "80 questions in 8 minutes" mode on the interview page, player levels (idea 1).
    Go where people are: quant/finance-career communities and university trading clubs for interview
    candidates; abacus teachers (one teacher brings a class) and Russian-speaking mental-arithmetic
    groups on VK and Telegram; short videos of record-pace flash runs; ask recordholders.org and the
    World Cup organisers to list the site. Ads: **not yet**. Apply to AdSense once the pages exist
    and visitors arrive (about 1–3 months); never on the flash screen or during a run; a full-screen
    ad between rounds pays best; Google's consent banner for the EU/UK; later Ezoic (~10k pageviews a
    month), then Mediavine/Raptive. A paid tier for interview candidates is likely worth more than ads.
17. **5 Nov: v8, real pages** (owner: "ok lets do this" to the pages, privacy policy and About page).
    `site/js/pages.js` lists every address with its search title, description and page text;
    `tools/build-pages.mjs` writes `site/<address>.html` per page from the `index.html` template,
    plus `404.html` and `sitemap.xml`; `main.js` routes by address (no reload between pages; old
    `#id` links move to the new address; the artifact preview keeps `#` addresses via
    `window.HASH_ROUTES`). Addresses: `/flash-anzan`, `/listening-anzan`, `/visual-anzan`, `/addition`,
    `/multiplication`, `/square-roots`, `/calendar-dates`, `/exact-division`, `/trading-interview`
    (the interview sprint, named for what people search), `/world-cup`, `/about`, `/privacy`.
    Page texts only state rules from the sources below, 2024 winning scores from the results
    page, and say where a setting is a practice default. Contact: hello@anzanarena.com, which needs
    Cloudflare Email Routing set up by the owner (forwarding to the owner's own inbox). The privacy
    policy says "we may use" Cloudflare Web Analytics, and must be updated before any ads appear.
    Next for search: Russian pages (`/ru/…`) with their own addresses, submit the sitemap.
    **Live on 5 Nov 2026** (owner: "go live"). Cloudflare skipped the first push because it had built
    the same commit for the review branch; a new commit fixed it (CLAUDE.md, shipping step 6). All
    13 addresses, 404, sitemap, redirects (www, http, `.html`, trailing slash) and old #links checked
    on the live site. **Open on 5 Nov:** Email Routing for hello@anzanarena.com (no MX record yet);
    Google Search Console verification is in DNS, so submit `https://anzanarena.com/sitemap.xml`
    there; release tags v7 and v8 on GitHub.
18. **16 Nov: v9, more languages** (owner: translate "to reach more audience"; picked Spanish +
    Portuguese, Japanese + Chinese, and Turkish, Indonesian, Vietnamese; skipped Kazakh, Kyrgyz,
    Uzbek for now; "make those translations accurate, and sound natural, not like just google
    page translation"). Each language file (`site/js/lang-<code>.js`) opens with its glossary.
    Choices: Spanish is neutral (tú) for Spain and Latin America; Portuguese is Brazilian (você);
    Turkish, Indonesian and Spanish/Portuguese address the reader informally, like learning apps;
    Chinese is Simplified (zh-Hans; Traditional for Taiwan/Hong Kong could follow). Japanese and
    Chinese use abacus terms: 桁/口 and 位/笔 for digits and numbers, 読上暗算/見取暗算 and
    听心算/看心算 for listening and visual anzan; the Japanese footer names 日本フラッシュ暗算協会 (its
    official name, checked on flash-anzan.com). **Addresses:** English stays at the root, every other
    language gets `/<code>/…` (Russian included, so old Russian visitors move from `/flash-anzan` to
    `/ru/flash-anzan`); `tools/build-pages.mjs` writes `site/<code>/` (126 pages + sitemap with
    hreflang). A visitor on an English address who saved another language, or whose device language is
    one of ours, moves to that language's address; the language switch keeps the page. Only the
    language in use is downloaded. Plurals and number separators follow each language (Intl), e.g.
    0,8 s in Spanish, 0.8秒 in Japanese. Fonts: Vietnamese pages use Be Vietnam Pro (the main fonts
    lack Vietnamese letters); Chinese pages use Chinese system fonts for headings. Fixed on the way:
    the flash results line showed an untranslated "d"; the square-root label is now one phrase so
    Japanese can put the number first; every page now loads css/js/icons by root-based paths
    (`/css/style.css`), because an English page moved to `/ru/…` asked for `/ru/favicon.svg`;
    `.gitattributes` keeps LF line endings on Windows. All checks pass (smoke test: 36 checks, run in
    Edge on the owner's PC because Playwright's Chromium download hung there).
    v8 is archived in `archive/v8`. **Live on 16 Nov 2026** (owner: "Yes, go live"): branch
    `claude/v9-languages` merged into `main` with `--no-ff` (merge commit 11367a6); Cloudflare
    deployed it about a minute later. Checked on anzanarena.com: a page in every language, `/es` →
    `/es/`, a translated 404 under `/ja/`, 10 hreflang links per page, 117 addresses in the sitemap,
    and the Chinese home page running in a browser with no console errors.
    **Open on 16 Nov:** submit `https://anzanarena.com/sitemap.xml` in Google Search Console and Bing
    again so the new addresses get found; release tag v9 on GitHub (owner); a read-through of each
    language by a native-speaking abacus teacher.

19. **24 Nov, local multiplayer review.** The owner requested a shared Interview sprint question,
    a point and a pull for the first correct answer, and two animated stick figures. The review
    build continues Claude's same-device draft with number-row, number-pad and touch controls.
    The default match starts five steps from each flag and has a two-minute timer. Reaching a
    flag ends the match. At the buzzer the ribbon decides the winner, with a draw at the center.
    The original draft and the review walkthrough are linked in [the multiplayer handoff](MULTIPLAYER_REVIEW.md).

## Events

| Event | Source | Format used |
|---|---|---|
| Flash Anzan | Japan Flash Anzan Association; All Japan Soroban Championship | Numbers flash in one spot. Digits 1–6, 2–60 numbers, seconds per number (no total time is shown, by request). Practice, series or speed ladder (10% faster per right answer, one mistake ends it). Official records, for reference: 15 three-digit numbers in 1.61 s (0.107 s each), 30 in 3.30 s. |
| Listening Anzan | UCMAS listening rounds; Japanese yomiage anzan | Browser voice reads the numbers, "minus" for subtractions. |
| Visual Anzan | UCMAS visual round | Columns with + and −, 8 minutes, score = right answers. |
| Addition | World Cup 2024 rules | Ten 10-digit numbers, 7 min, +1 right / −1 wrong, never below 0. |
| Multiplication | World Cup 2024 rules | 8 × 8 digits, 10 min, same scoring. |
| Square roots | World Cup 2024 rules | 6-digit numbers, 8 significant digits, right if within 0.000005, 10 min. |
| Calendar dates | World Cup 2024 rules | Weekdays of dates 1600–2100 shown as 08-12-1721; keys 1–7 = Mon–Sun; 1 min; score = right answers before the 2nd mistake. |
| Exact division | Memoriad | 10-digit ÷ 5-digit = 5-digit. Time limit is a practice default. |
| Interview sprint | Not a contest; settings from Zetamac | Mixed + − × ÷ with editable ranges, next problem appears when the answer is right, 120 s by default. |

World Cup rounds start with the rulebook's "Neurons: on the ready, go!" and give
sound signals at 5 minutes, 1 minute and 10 seconds left.

## How v2 looks

- Home: a live flash screen in the hero, then picture cards in three groups:
  Flash & listen, World Cup (highlighted band, "official rules"), Interview.
- Event page: a live preview (flashing numbers at your settings, a sample task, an
  animated calendar), rule chips with icons, level tiles (Easy … Record / World Cup),
  a Start button, a Customize panel with picture controls (digit samples, number dots,
  speed slider, fade diagram, sound buttons, mode tiles) and a bar chart of recent runs.
- Flash display: synthesised pick / wood / beep sound timed to each number; cut,
  fade out, or fade in and out; adjustable time on screen and fade length.

## v4 details

- **Interview sprint** follows Zetamac's settings: Addition (2–100) + (2–100), Subtraction =
  addition in reverse, Multiplication (2–12) × (2–100), Division = multiplication in reverse,
  every range editable; durations 30 / 60 / 120 / 300 / 600 s (120 default). Run screen:
  "Seconds left" and "Score" on top, "a + b = [ ]" in one line, next problem as soon as the
  typed answer is right. Source: https://arithmetic.zetamac.com/
- **Streak** = right answers in a row across every event, shown in the top bar (flame and
  number, rolls up on each right answer, shakes and resets on a miss). Flash and listening
  show it on the answer screen; calendar (with ✓/✗ on) and the sprint show it live; written
  events (World Cup, visual anzan) count the answers in task order when the round ends.
  The old "days in a row" counter is no longer shown.
- **Light/dark** toggle in the top bar (remembered); default follows the device.
- **Language** switch in the top bar: English and Russian (Русский) in v4; nine languages since
  v9 (see decision 18 and README "Languages"). Code uses the English text as the key
  (`t('Start')`); each language lives in `js/lang-<code>.js`, listed in `js/languages.js`.
  Separators, plurals, weekday and month names come from the browser (Intl). The listening
  voice defaults to the interface language.
- **Event page layout:** title and rule chips on top; live preview on the left; main controls
  on the right (Digits, Numbers, Speed as "− value +" with a slider; Subtraction; Mode);
  Start under them; "Advanced settings" below (presets or world records, look, sound,
  colour, digit size, font).
- **Flash world-record modes** (Advanced settings, shown per number, no totals):
  Guinness 2024 15 × 3d at 0.107 s; Guinness 2025 30 × 3d at 0.110 s; All Japan
  Championship records 2019 (0.109 s), 2012 (0.113 s), 2010 (0.122 s), all 15 × 3d.
- **Smoother preview:** dots are reused instead of rebuilt, the preview pauses when scrolled
  out of view, and the sticky top bar no longer uses a costly blur.

## World Cup mode (v3)

- The four standard events in the rulebook's order: Calendar (1 min), Addition (7),
  Multiplication (10), Square roots (10) = 28 min. "Short" keeps the calendar minute
  and uses 2, 3 and 3 minutes (9 min).
- A break screen between rounds shows the four stations, the time and the 2024 gold score.
- Scoring follows the rulebook's combination rule: each event gives
  100 × your score ÷ the winner's score, here the 2024 gold medallist's score, so the
  maximum is 400. In the short version the medal scores are scaled by time.
- Final screen: total points, one bar per event with gold, silver and bronze marks from
  2024, and a medal badge for any event where you would have reached the podium.
- 2024 top three (worldmentalcalculation.com results): Calendar 100 / 62 / 61;
  Addition 29 / 22 / 20 points; Multiplication 25 / 17 / 17; Square roots 82 / 61 / 26.
- The calendar round in World Cup mode has no ✓/✗ feedback, as in the contest.

## Flash settings (v3)

- Main: Digits (plain 1–6 selector), Numbers, Speed (−/+ in 0.1 s steps, typed value,
  slider from fast to slow), Subtraction, Mode.
- Advanced settings: Look (cut / fade, time on screen, fade length), Sound (pick, wood,
  beep, off, volume), Colour (grid, auto, paper, warm, white, green, amber, blue board), Digit size
  (S, M, L, XL), Font (mono, sans, gothic, serif).
- Answer screen: the numbers in a written column (minus numbers in red), a total line,
  and your answer underneath when it was wrong.

## Streaks (v2)

- **Answers in a row** (flash, listening, and calendar when ✓/✗ feedback is on): a flame
  badge that bumps with every right answer, sparks and a chime at 3, 5, 10, 15, 20, 25,
  30, 40, 50, 75, 100, then every 50. A miss shows "streak ended at N" with a shake.
  The series summary shows the best streak.
- **Days in a row** (top bar): counts days with at least one finished run; resets after a
  missed day. A new day rolls the number up, bursts sparks and shows "N days in a row".
- Stored in the visitor's browser only.

## Next ideas

1. **Ranking system / player levels (owner's idea, 5 Nov 2026).** Make progress feel like a game:
   a player level that rises with practice. Starting thoughts, to agree with the owner first:
   ranks modelled on soroban grades (10 kyu → 1 kyu → 1 dan → 10 dan) or simple levels 1–50;
   XP for every right answer, more for harder settings (more digits, faster speed, World Cup
   events); a level-up animation in the same style as the streak; a rank badge in the top bar
   and on the results screen; maybe unlocks (new colours, record modes). Later: shared
   leaderboards per rank (needs a server, e.g. Cloudflare Workers).
2. World Cup mode extras: the 5 "surprise" rounds the real contest adds (e.g. mixed
   products, fractions), and a two-round option where the better round counts, as in
   the rulebook.
3. Self-host fonts (name, domain and hosting are done: anzanarena.com on Cloudflare Workers).
4. Daily challenge built from the date (no server) with a shareable result card.
5. Leaderboards on Cloudflare Workers (free tier).
6. Teacher plan for abacus schools (class codes, homework, progress).
7. More languages. Done in v9: Russian, Spanish, Portuguese, Turkish, Indonesian, Vietnamese,
   Japanese, Chinese, each at its own addresses. Candidates next: Kazakh, Kyrgyz, Uzbek (offered
   16 Nov, not picked yet), Traditional Chinese, Korean, German, Hindi; Arabic and Persian need
   right-to-left layout first. A native speaker's read-through of each language is worth asking
   abacus teachers for.
8. Interview page: an "80 questions in 8 minutes" test mode; later a paid tier (decision 16).

## Things to keep in mind

- Results are practice only. The Japan Flash Anzan Association recognises records only
  on its own software. Its trademark is the association's name, not "flash anzan"; do not
  use its name, logo or the "宮本式" label.
- Listening Anzan depends on the voices installed on the visitor's device.

## Sources

- Mental Calculation World Cup 2024 rules: https://www.recordholders.org/downloads/worldcup/rules-en.pdf
- Japan Flash Anzan Association, records: https://www.flash-anzan.com/record.html
- Japan Flash Anzan Association, software and trademark: https://www.flash-anzan.com/aboutflashanzan.html
- Memoriad categories: https://worldmentalcalculation.com/memoriad/
- 2025 All Japan Soroban Championship rules: https://soroban.or.jp/soroban-wp/wp-content/uploads/2025/02/1b09beb372956d801c2bac55418cb04a.pdf
- Mental Calculation World Cup 2024 results (top three per event): https://worldmentalcalculation.com/2024/09/20/mental-calculation-world-cup-2024-results/
- UCMAS visual round (200 problems, 8 minutes), news report: https://www.nacion.com/el-pais/educacion/estudiantes-costarricenses-ganan-medalla-de-bronce/MQBUUD77PFEE3HEJ3JNB4XUO5I/story/
