# Earlier versions

Each folder is the complete code of one version, exactly as it shipped. The current version
is `../site/`. Nothing in this folder is published (Cloudflare only serves `site/`).

| Version | What changed | Frozen artifact |
|---|---|---|
| v1 | First build: 9 events, flash anzan with pick sound and fading numbers. Text-heavy. | https://claude.ai/artifact/5cGqwXfoJxLSgpGe15h7sJ |
| v2 | Visual redesign: picture cards, live previews, level tiles, Customize panel, results chart, streaks. | https://claude.ai/artifact/CvMeuHt7jiQSRQtmckV3zH |
| v3 | World Cup mode; no total time; speed −/+ in 0.1 s; Advanced settings; answers as a column. | https://claude.ai/artifact/6rPq8BNHZMCDjuF4NFz5rw |
| v4 | Zetamac-style sprint; streak = right answers in a row; light/dark; English/Russian; controls beside the preview. | https://claude.ai/artifact/XSacSgbvsdqhcF7sSMdeo7 |
| v5 | Flash screens follow light/dark; colours Auto and Paper. | https://claude.ai/artifact/46JiMSuMYfHb7YwPVZE76b |
| v6 | Test: Flash Anzan on grid lines (colour Grid); redrawn square-root sign. | https://claude.ai/artifact/3R1Z97X7Nf1EB4fcfznWkP |
| v7 | Flash defaults 1 digit × 10 at 0.8 s; layout setting for × and ÷; first web release (favicon, link preview, headers). | https://claude.ai/artifact/UWZWqFFMdMUFQXb4WNYnNM |
| v8 | A real address per page, page texts, About, Privacy, footer, sitemap. | https://claude.ai/artifact/Ry7J7AxnmPpqGbGP81kAJV |
| v9 | 7 more languages (Spanish, Portuguese, Turkish, Indonesian, Vietnamese, Japanese, Chinese), each with its own addresses (`/es/flash-anzan`). | https://claude.ai/artifact/SnkuMkUFknb4ghZJxn8qRi |
| v10 | Local review build in `../site/`. Two players race on the same Interview sprint question and pull a shared rope. | [Review notes](../MULTIPLAYER_REVIEW.md) |

[`v10-claude-draft/site/`](v10-claude-draft/site/) preserves the 18 site files Claude added or changed on top of `e9ef309`. These were copied and checked byte for byte before the multiplayer follow-up. The other files in that base commit complete the original draft.

Each numbered release folder also holds that version's `PLAN.md` (the project log as it was then).

## Look at an old version

```bash
cd archive/v3 && python3 -m http.server 8000
```

Then open http://localhost:8000. Settings and results are shared through the browser's
storage, so an old version may show settings saved by a newer one.

## Go back to an old version

Copy its `css/` and `js/` folders over `site/css` and `site/js`. Keep `site/index.html`
(it has the web-only tags: favicon, link preview, theme script) unless the old version's
page structure differs; v1–v3 used a different top bar, so take their `index.html` body too.

## When a new version ships

Before changing `site/` for version N+1, copy the current `site/` to `archive/vN/`
(without the web-only image files) and add a row above.
