# Anzan Arena

Mental arithmetic practice in contest formats: flash anzan, listening and visual anzan,
and the Mental Calculation World Cup and Memoriad events. See `PLAN.md` for the event
rules, sources and roadmap.

## Run locally

It is a static site with no build step. ES modules need a web server, so serve the folder:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Deploy

Upload the folder to any static host. Cloudflare Pages: create a project, set no build
command and the output directory to `/`.

## Layout

- `index.html`: page shell
- `css/style.css`: all styles; colour and font tokens at the top
- `js/main.js`: routing, home page, settings forms
- `js/disciplines.js`: every event's rules text, presets, settings and scoring
- `js/anzan.js`: flash and listening runs (frame-timed display, speech)
- `js/sheet.js`: timed written tasks (World Cup events, visual anzan)
- `js/rapid.js`: one-question-at-a-time rounds (calendar, sprint)
- `js/audio.js`: synthesised pick, wood block and beep sounds
- `js/stage.js`: full-screen play layer and countdown
- `js/storage.js`: settings and results in localStorage
- `js/util.js`: random numbers, BigInt maths, formatting
