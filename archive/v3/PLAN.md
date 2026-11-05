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
| v3 | 5 Nov 2026 | World Cup mode (4 events in a row, scored against the 2024 medallists). From the owner's comments on v2: no total time anywhere, speed −/+ in 0.1 s steps, plain 1–6 digit selector, Advanced settings (look, sound, colour, digit size, font). Answer screen shows the numbers as a column. | (this copy) |

Latest: https://claude.ai/artifact/7brWJvFZJDuaQ7FNvppPKd

## How to pick this up in a new session

- Every artifact link holds the complete source: `index.html`, `css/style.css`,
  `js/*.js`, `PLAN.md`, `README.md`. In Claude Code, read the files with the Artifact
  tool (`action: "read"`, the link as `url`, a file as `path`, e.g. `js/main.js`), or
  list them with `action: "list"`, `scope: "files"`.
- The published `index.html` has no `<!doctype>`/`<html>`/`<head>`/`<body>` wrapper
  (the artifact host adds one). For a normal website, wrap it again: doctype, html,
  head with `<meta charset="utf-8">` and the viewport meta, then body.
- Run locally: `python3 -m http.server 8000` in the folder, open http://localhost:8000.
- GitHub was not connected on 5 Nov 2026. Once it is, put the code in a repo and tag
  each version (v1, v2, ...).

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
| Interview sprint | Not a contest | Mixed + − × ÷, next problem appears when the answer is right, 2 min. |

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
  beep, off, volume), Colour (warm, white, green, amber, blue board), Digit size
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

1. World Cup mode extras: the 5 "surprise" rounds the real contest adds (e.g. mixed
   products, fractions), and a two-round option where the better round counts, as in
   the rulebook.
2. Name and domain; deploy on Cloudflare Pages; self-host fonts.
3. Daily challenge built from the date (no server) with a shareable result card.
4. Leaderboards on Cloudflare Workers (free tier).
5. Teacher plan for abacus schools (class codes, homework, progress).
6. Translations (Russian, Japanese).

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
