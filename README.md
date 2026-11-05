# Anzan Arena

Mental arithmetic practice in contest formats: flash anzan, listening and visual anzan,
and the Mental Calculation World Cup and Memoriad events. Start with `PLAN.md`: it is the
project log (versions and their links, decisions, rules, next steps).

## Run locally

It is a static site with no build step. Everything that goes on the web is in `site/`.
ES modules need a web server, so serve that folder:

```bash
cd site && python3 -m http.server 8000
```

Then open http://localhost:8000.

## Deploy (Cloudflare Workers, from GitHub)

Repository: https://github.com/adm080/anzan_arena. `wrangler.jsonc` tells Cloudflare to
publish only `site/` as static files; `PLAN.md` and this README stay private.

1. Sign in at dash.cloudflare.com (a free account is enough).
2. Workers & Pages → Create application → Import a repository → pick `adm080/anzan_arena`.
3. Keep the defaults: project name `anzan-arena` (must match `name` in `wrangler.jsonc`),
   build command empty, deploy command `npx wrangler deploy`, path `/`.
4. Deploy. The live site is https://anzanarena.com (attached under the Worker's Settings →
   Domains & Routes). `wrangler.jsonc` turns the workers.dev address off.
5. Domain: Domain Registration → Register domains → buy the name (Cloudflare charges cost
   price, about $10–11 a year for .com). Then in the Worker: Settings → Domains & Routes →
   Add → Custom domain → enter it. Cloudflare adds the DNS record and HTTPS by itself.
6. `site/index.html` names the domain in `og:image`, `og:url` and the canonical link
   (`https://anzanarena.com/`); change all three if the domain ever changes.
7. Optional: Web Analytics in the Cloudflare dashboard (free, no cookies).

After that, every push to `main` updates the live site, and every other branch gets its own
preview address. Mark each shipped version as a GitHub release: Releases → Draft a new
release → new tag `v8` on `main`.

Without Git: zip the contents of `site/` and drag it into a Cloudflare Pages upload instead.

Extra files added for the web in `site/`: `favicon.svg`, `apple-touch-icon.png`,
`og-image.png` (link preview), `robots.txt`, `_headers` (basic security headers,
read by Cloudflare).

## Checks

```bash
node tools/check-i18n.mjs   # every visible string has a Russian translation
node tests/logic.mjs        # World Cup rulebook examples, square-root tolerance, number generator
node tests/smoke.cjs        # serves site/ and plays every feature in Chromium
```

`tests/smoke.cjs` needs Playwright with Chromium (preinstalled in Claude cloud sessions;
elsewhere `npm i -D playwright && npx playwright install chromium`). Add a folder name to test
an older version, e.g. `node tests/smoke.cjs archive/v6` (older versions fail newer checks).

## Earlier versions

`archive/v1` … `archive/v6` hold the complete code of every earlier version, with a table of
what changed and how to view or restore one in `archive/README.md`.

## Artifact preview

`node tools/make-artifact.mjs` writes `.artifact/index.html`, the page without its
`<html>`/`<head>`/`<body>` wrapper, for publishing a preview as a claude.ai artifact (with
`site/css` and `site/js` as files).

## Layout

- `site/index.html`: page shell (a full HTML document; the artifact copy has no wrapper)
- `site/css/style.css`: all styles; colour and font tokens at the top
- `site/js/main.js`: top bar (streak, language, theme, sound), home page, event pages, live previews, controls, results chart, one-time settings migrations
- `site/js/disciplines.js`: every event's rules text, presets, settings and scoring
- `site/js/worldcup.js`: World Cup mode (round order, 2024 medal scores, break and final screens)
- `site/js/anzan.js`: flash and listening runs (frame-timed display, speech)
- `site/js/sheet.js`: timed written tasks (World Cup events, visual anzan)
- `site/js/rapid.js`: one-question-at-a-time rounds (calendar, sprint)
- `site/js/audio.js`: synthesised pick, wood block and beep sounds
- `site/js/stage.js`: full-screen play layer and countdown
- `site/js/fx.js`: streak effects (flame badge, sparks, number roll)
- `site/js/icons.js`: inline SVG icons
- `site/js/i18n.js`: language switch, `t()` translation, plurals, dates
- `site/js/lang-ru.js`: Russian text (keys are the English strings)
- `site/js/storage.js`: settings, results and the answer streak in localStorage
- `site/js/util.js`: random numbers, BigInt maths, formatting
- `archive/`: earlier versions (not published)
- `tests/`: `logic.mjs` and `smoke.cjs` (not published)
- `tools/`: `check-i18n.mjs`, `make-artifact.mjs` (not published)
- `CLAUDE.md`: standing rules and checklist for Claude sessions
