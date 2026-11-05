# Anzan Arena: notes for Claude sessions

Mental arithmetic practice site (flash anzan, World Cup events, interview sprint).
**Read `PLAN.md` first**: it is the project log (versions, every decision the owner made, open
questions, next steps). `README.md` has run and deploy steps.

## Where things are

- `site/` is the live website: static files, no build step. Cloudflare Workers publishes only
  this folder (`wrangler.jsonc`); every push to `main` redeploys
  https://anzan-arena.munash2006.workers.dev
- `archive/vN/` holds earlier versions exactly as shipped (`archive/README.md`).
- `tests/` and `tools/` are checks and helpers; they are not published.
- Copies of the project log also live in Google Drive, folder "Anzan Arena"
  ("project log (start here)"); GitHub's `PLAN.md` is the one to keep current.

## The owner's standing rules (from PLAN.md decisions; keep them)

- Few words, many visuals. Show settings as pictures and controls, not paragraphs.
- Flash anzan never shows total time; speed is always seconds per number.
- Flash defaults: 1 digit, 10 numbers, 0.8 s, Series of 5. Wood is the first sound.
- Light mode on a first visit; the moon/sun button choice is remembered.
- The streak is right answers in a row, across every event.
- Contest formats follow the sources listed in PLAN.md. Don't invent rules; label anything
  that is a practice default. Results are practice only, never "official records".
- Every visible string goes through `t('English text')` and needs a Russian entry in
  `site/js/lang-ru.js`.
- To change a default for people who already have saved settings, add a one-time migration
  in `renderEvent()` in `site/js/main.js`, keyed by a pref (see `v4-wood` … `v7-flash-defaults`).

## Before you call a change done

```bash
node tools/check-i18n.mjs      # every string has Russian
node tests/logic.mjs           # rulebook examples, root tolerance, number generator
node tests/smoke.cjs           # plays every feature in Chromium (preinstalled in cloud sessions)
```

Then look at the changed pages yourself, in light and dark mode and at phone width
(screenshots from the smoke test land in `tests/screenshots/`).

## Shipping a new version

1. Copy the current `site/css` and `site/js` (and `index.html`) to `archive/vN/`, and add a row
   to `archive/README.md`.
2. Make the change in `site/`, run the checks above.
3. Add a row to the Versions table in `PLAN.md` and a numbered entry under Decisions.
4. For the owner to review before it goes live, publish an artifact preview:
   `node tools/make-artifact.mjs`, then publish `.artifact/index.html` with `site/css/style.css`
   and `site/js/*.js` as files. Freeze a copy per version and put its link in PLAN.md.
5. Push to `main` only when the owner wants it live. Tags and releases (`v8`, …) are made by the
   owner on GitHub; cloud sessions cannot push tags.

## Owner feedback

The owner usually leaves comments on artifact pages, often on the newest frozen copy, and then
says "look at the notes". Read them with `ArtifactComments` (`action: "read"`) on the newest
frozen link and the latest link, both listed in PLAN.md.
