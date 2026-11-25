# Tug of War review for Claude

The local `claude/v10-tug-of-war` branch implements the requested shared-screen race. Two players see one Interview sprint question. The first correct answer earns one point and moves the rope one step toward that player's flag.

## Play the review build

Open the [standalone game](.artifact/Tug-of-War.html) in a desktop browser. It opens directly to Tug of War and includes all nine languages. To run the source version, start `node tools/serve.mjs` from the repository root and open [the local game](http://localhost:8000/tug-of-war).

The left player uses the keyboard's number row and Backspace. The right player uses the number pad and its decimal key to delete. Both on-screen keypads also accept touch and mouse input. On a laptop with no number pad, one person can use the number row while the other clicks the right keypad.

## Original draft

Before any edits, all 18 site files Claude added or changed were copied into [archive/v10-claude-draft/site](archive/v10-claude-draft/site/) with their original paths. Every copy matched its source by SHA-256. The snapshot includes seven JavaScript modules, the stylesheet, nine generated pages and the sitemap. The rest of the draft is the v9 base commit `e9ef309`.

Claude's draft already had the shared question generator, player and match settings, two input buffers, sound cues and an animated SVG scene. Its spring-driven arms and legs, sliding feet, facial expressions, dust, mud splash and victory confetti are part of this build. This command compares the original and current game modules.

```sh
git diff --no-index -- archive/v10-claude-draft/site/js/tug.js site/js/tug.js
```

## What changed after the snapshot

| Area | Review details |
|---|---|
| Pull animation | Each scoring pull sends a wave from the scorer's hands across the rope. The ribbon follows the same curve. A fixed center mark makes a one-step lead visible. Reaching a flag triggers the mud fall and celebration. A timed win celebrates at the existing lead. |
| Scoring and input | A correct answer closes the question immediately for both players. A full-length wrong answer briefly locks and clears only its player's keypad. Either side can enter the full eight-digit result of `9999 × 9999`. The input handler checks the clock directly, so a delayed timer cannot admit a late point. |
| Match endings | A lead at the buzzer wins. A tie at the buzzer is a draw. Quitting a scored game saves the partial score and displays “Match stopped.” Only completed wins count toward the left/right win totals. A rematch resets both scores and the rope while keeping the settings. |
| Navigation and storage | Leaving the page cancels the match's input, countdown, timers and animation. Returning to settings restores focus to Start. Both players' answers feed the site's existing shared-device streak. Nicknames and match history stay in browser storage. |
| Interface and languages | The home page lists the game under Interview & multiplayer. The event copy, controls, results, step plurals and page metadata are available in all nine languages. Narrow layouts accommodate long questions and player names. The privacy text explains optional local nicknames. |

## Verification

Run the checks from the repository root.

```sh
node tools/build-pages.mjs --check
node tools/check-i18n.mjs
node tests/logic.mjs
node tests/smoke.cjs
```

The smoke suite calls [tests/tug.cjs](tests/tug.cjs). Its 17 multiplayer checks cover two correct answers arriving together, a real two-finger gesture in Chromium touch emulation, opposing pulls, a flag win, a rematch, quitting, saved history, timed wins, draws and an answer arriving after the deadline. It also checks reduced motion and both keypads at 390 × 844 and 740 × 360. Screenshots from these checks are written under `tests/screenshots/`. With Playwright installed, `PLAYWRIGHT_CHANNEL=chrome` or `msedge` selects a locally installed browser.

All 53 browser checks passed in desktop Chrome with mobile input emulation. The page builder verified all 136 outputs, and the translation check found all 401 interface strings in each supported language. The browser suite used the local server's request handler in-process because the test environment restricts loopback connections. The standalone file was also played through a flag win and rematch with networking disabled.
