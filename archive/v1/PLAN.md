# Anzan Arena: plan

Working name for the mental arithmetic site. Planned 5 November 2026, building on the
4 November research in Google Drive ("Web game business research", "Web game ad revenue
and running costs").

## What is built (v0)

A static site (HTML, CSS, JavaScript, no build step, no server) with nine events.
Settings and results are saved in the visitor's browser.

| Event | Source | Format used |
|---|---|---|
| Flash Anzan | Japan Flash Anzan Association, All Japan Soroban Championship | Numbers flash one at a time. Choose digits (1–10), how many numbers (2–100) and seconds per number or total time. Modes: practice, series, speed ladder (10% faster after each right answer, one mistake ends it). |
| Listening Anzan | UCMAS listening rounds, Japanese yomiage anzan | Numbers read aloud by the browser's voice, with "minus" for subtractions. |
| Visual Anzan | UCMAS visual round | Columns of numbers with plus and minus signs; 8 minutes; score = right answers. |
| Addition | World Cup 2024 rules | Ten 10-digit numbers, 7 minutes, +1 right / −1 wrong, never below 0. |
| Multiplication | World Cup 2024 rules | 8 digits × 8 digits, 10 minutes, same scoring. |
| Square roots | World Cup 2024 rules | 6-digit numbers, 8 significant digits, right if within 0.000005 of the true root, 10 minutes. |
| Calendar dates | World Cup 2024 rules | Weekday of dates 1600–2100, shown as 08-12-1721, keys 1–7 = Monday–Sunday, 1 minute, score = right answers before the second mistake. |
| Exact division | Memoriad | 10-digit ÷ 5-digit = 5-digit answer. Time limit is a practice default (not found in sources). |
| Interview sprint | Not a contest; trading-firm screening tests | Mixed + − × ÷, auto-advances when the answer is right, 2 minutes by default. |

World Cup rounds start with the rulebook's command "Neurons: on the ready, go!" and sound
signals at 5 minutes, 1 minute and 10 seconds left, as in the rules.

### Flash display details

- **Pick sound**: synthesised in the browser (no audio files), scheduled on the audio
  clock so each pick lands with its number. Choice of pick, wood block or beep, plus volume.
- **Fade**: cut, fade out, or fade in and out, with adjustable fade length.
- **Number on screen**: the share of each slot the number is visible (40–100%). The blank
  gap makes a repeated digit read as a new number.
- No number repeats the one before it. With subtraction on, the running total never goes
  below zero, as on an abacus.
- Timing runs on the display's frame clock, so it is accurate to one frame (about 16 ms
  at 60 Hz). Record pace (15 numbers in 1.61 s) is about 6 frames per number.

## Who it is for, and how it could earn

The 4 November research found that sites for school children earn the least from ads
(child-directed ad rules, school-calendar traffic) and that the trading-interview
audience is small, growing and willing to pay.

1. **Abacus students, their parents and teachers.** The biggest flash anzan audience,
   and mostly children, so ads pay poorly. They do pay for contests and exams: the Japan
   Flash Anzan Association's online Challenge Cup charges ¥1,800–3,200 per entry and drew
   754–968 entrants per round in 2025–26. A **teacher plan** (class codes, set homework,
   progress reports) is the likely paid product.
2. **Adult mental calculators** (World Cup, Memoriad). Small, but the only free tool
   they are pointed to is the Memoriad desktop program. Good for reputation and links.
3. **Trading-interview candidates.** Interview sprint plus the World Cup events. Free
   with a paid tier, as the earlier research recommended.

## Next steps

1. Pick a name and domain; host on Cloudflare Pages (about $11 a year for the domain).
2. Self-host the fonts (GDPR), add offline support, translations (Russian, Japanese).
3. Daily challenge generated from the date (no server) with a shareable result.
4. Leaderboards on Cloudflare Workers (free up to about 100,000 requests a day).
5. Teacher mode: class codes, assignments, progress export.
6. Abacus-friendly problems: the official flash software chooses numbers that are easy to
   picture on the beads. Its rules are not published, so this needs input from a
   soroban teacher.

## Things to keep in mind

- Results here are not official records. The Japan Flash Anzan Association recognises
  records only on its own software. Its registered trademark is the association's name,
  not the words "flash anzan", but the site should not use its name, logo or the
  "宮本式" (Miyamoto-style) label.
- Listening Anzan depends on the voices installed on the visitor's device.

## Open questions

- Final name and domain.
- Main audience first: abacus schools (teacher plan) or adults/interview candidates?
- Which languages besides English?

## Sources

- Mental Calculation World Cup 2024 rules: https://www.recordholders.org/downloads/worldcup/rules-en.pdf
- Japan Flash Anzan Association, records: https://www.flash-anzan.com/record.html
- Japan Flash Anzan Association, about the software and trademark: https://www.flash-anzan.com/aboutflashanzan.html
- Japanese Wikipedia, 暗算 (flash anzan section): https://ja.wikipedia.org/wiki/暗算
- Memoriad categories: https://worldmentalcalculation.com/memoriad/
- 2025 All Japan Soroban Championship rules (3 digits, up to 20 numbers): https://soroban.or.jp/soroban-wp/wp-content/uploads/2025/02/1b09beb372956d801c2bac55418cb04a.pdf
- UCMAS visual round (200 problems, 8 minutes), news reports: https://www.nacion.com/el-pais/educacion/estudiantes-costarricenses-ganan-medalla-de-bronce/MQBUUD77PFEE3HEJ3JNB4XUO5I/story/
