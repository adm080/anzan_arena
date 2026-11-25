# Anzan Arena

Mental arithmetic practice in contest formats: flash anzan, listening and visual anzan,
and the Mental Calculation World Cup and Memoriad events. Start with `PLAN.md`: it is the
project log (versions and their links, decisions, rules, next steps).

## Run locally

It is a static site: everything that goes on the web is in `site/`, and Cloudflare runs no
build. Serve it with the small server in `tools/`, which answers like Cloudflare does
(`/flash-anzan` from `site/flash-anzan.html`, `/es/flash-anzan` from `site/es/flash-anzan.html`,
unknown addresses with the nearest `404.html`):

```bash
node tools/serve.mjs
```

Then open http://localhost:8000.

## Pages and addresses (v8)

Every page has its own address (`/flash-anzan`, `/trading-interview`, `/about`, `/privacy`, …)
so search engines can list each one. `site/js/pages.js` holds them all: the address, the search
title and description, and the short text at the bottom of the page. `tools/build-pages.mjs`
turns that into one HTML file per page (`site/<address>.html`, with its own title, description,
canonical link and link preview), plus `site/404.html` and `site/sitemap.xml`; it uses
`site/index.html` as the template. After changing `pages.js` or `index.html`, run it and commit
the files it writes:

```bash
node tools/build-pages.mjs
```

In the browser, `main.js` reads the address and draws the page; links between pages switch
without reloading. Old links such as `anzanarena.com/#interview-sprint` move to the new address.

## Two-player tug of war

Open `/tug-of-war` to play on one device. The left player uses the keyboard's number row and
the right player uses its number pad. Each player can also tap or click their on-screen keypad.
Both see the same Interview sprint problem. The first correct answer pulls the rope one step.
See [the multiplayer review notes](MULTIPLAYER_REVIEW.md) for the original draft and test cases.

## Languages (v9)

English, Russian, Spanish, Portuguese (Brazil), Turkish, Indonesian, Vietnamese, Japanese and
Simplified Chinese. `site/js/languages.js` lists them; each one's text is in
`site/js/lang-<code>.js` (keys are the English strings), and the browser downloads only the
language in use. English lives at the root; every other language has its own addresses
(`/es/`, `/es/flash-anzan`, `/ja/privacy`), which `tools/build-pages.mjs` writes into
`site/<code>/` with translated titles and descriptions, `<html lang>`, and `hreflang` links to
the same page in every language (also in `sitemap.xml`), so search engines show each visitor
their own language. An English address opened by someone who chose another language (or whose
device is set to one) moves to that language's address. The language switch keeps the page.

To add a language: add it to `languages.js`, copy `lang-ru.js` to `lang-<code>.js`, translate
the values and `PLURALS`, then run `node tools/build-pages.mjs` and `node tools/check-i18n.mjs`.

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
6. The domain is named in `SITE_URL` in `site/js/pages.js` and in `og:image` in
   `site/index.html`, and in `site/robots.txt`; change them (and run `tools/build-pages.mjs`)
   if the domain ever changes.
7. Optional: Web Analytics in the Cloudflare dashboard (free, no cookies).

After that, every push to `main` updates the live site. Other branches are built but get no
preview address (`preview_urls` is off). Mark each shipped version as a GitHub release: Releases → Draft a new
release → new tag `v8` on `main`.

Without Git: zip the contents of `site/` and drag it into a Cloudflare Pages upload instead.

Extra files added for the web in `site/`: `favicon.svg`, `apple-touch-icon.png`,
`og-image.png` (link preview), `robots.txt`, `_headers` (basic security headers,
read by Cloudflare).

## Checks

```bash
node tools/build-pages.mjs --check   # the page files match site/js/pages.js and index.html
node tools/check-i18n.mjs   # every visible string is translated in every language
node tests/logic.mjs        # World Cup rulebook examples, square-root tolerance, number generator
node tests/smoke.cjs        # serves site/ and plays every feature in Chromium
```

`tests/smoke.cjs` needs Playwright with Chromium (preinstalled in Claude cloud sessions;
elsewhere `npm i -D playwright && npx playwright install chromium`). Add a folder name to test
an older version, e.g. `node tests/smoke.cjs archive/v6` (older versions fail newer checks).

## Earlier versions

`archive/v1` … `archive/v9` hold the complete code of every earlier version, with a table of
what changed and how to view or restore one in `archive/README.md`.

## Artifact preview

`node tools/make-artifact.mjs` writes `.artifact/index.html`, the page without its
`<html>`/`<head>`/`<body>` wrapper, for publishing a preview as a claude.ai artifact (with
`site/css` and `site/js` as files). The preview has no per-page files, so it sets
`window.HASH_ROUTES` and its pages use `#flash-anzan` addresses instead.

## Layout

- `site/index.html`: page shell and template for every page (a full HTML document; the artifact copy has no wrapper)
- `site/<address>.html`, `site/404.html`, `site/sitemap.xml`: written by `tools/build-pages.mjs`; don't edit by hand
- `site/js/pages.js`: every address with its search title, description and page text (About, Privacy included)
- `site/css/style.css`: all styles; colour and font tokens at the top
- `site/js/main.js`: addresses and routing, top bar (streak, language, theme, sound), home page, event pages, About/Privacy/not-found pages, footer, live previews, controls, results chart, one-time settings migrations
- `site/js/disciplines.js`: every event's rules text, presets, settings and scoring
- `site/js/worldcup.js`: World Cup mode (round order, 2024 medal scores, break and final screens)
- `site/js/anzan.js`: flash and listening runs (frame-timed display, speech)
- `site/js/sheet.js`: timed written tasks (World Cup events, visual anzan)
- `site/js/rapid.js`: one-question-at-a-time rounds (calendar, sprint)
- `site/js/tug.js`: two-player match, keyboard and touch controls, animated figures and rope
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
- `tools/`: `build-pages.mjs`, `serve.mjs`, `check-i18n.mjs`, `make-artifact.mjs` (not published)
- `CLAUDE.md`: standing rules and checklist for Claude sessions
