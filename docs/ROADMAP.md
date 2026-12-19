# Roadmap

## Current milestone: M1, visual prototype (implemented, awaiting owner review)

Frontend only, mock data. Goal: judge the emotional and visual experience and record real rendering performance.

Plan: `docs/superpowers/plans/2026-12-16-m1-visual-prototype.md`. Visual direction: `docs/VISUAL.md`. Measurements: `docs/PERF-M1.md`.

### Acceptance checklist (from VISUAL.md §14)

Items marked **owner** need a person to look; the rest have evidence.

- [ ] **owner** The scene feels calm and intimate on first load, on a phone and a desktop. (Checked from screenshots only; see "Tuning notes".)
- [x] Pan and zoom work with mouse, touch (pinch) and keyboard, and stay inside the lake. Scripted real-browser run, mouse/touch/keyboard. Real phone not tried.
- [x] Candles at all three detail levels look consistent. Reviewed in screenshots at zoom 0.5, 1.2, 2.6.
- [ ] **owner** All seven emotions are distinguishable. **Checked: not distinguishable by colour alone** under red-green deficiencies and with no colour vision (PERF-M1.md, VISUAL.md §15). Names are always in text; a second in-scene cue is a decision for the owner.
- [x] Light, support, extend, expire and delete moments behave as in §7.2 using mock data. Scripted run of each moment.
- [x] Reduced-motion mode follows §10 (OS setting and the in-app calm switch).
- [x] The candle list offers the same functions as the canvas, keyboard only.
- [x] A language switch (English and Korean) changes all UI text. Layout checked on desktop and a 390 px wide screen.
- [ ] Frame-time results for 50 / 100 / 500 / 1,000 candles on at least one desktop **and one phone**. Desktop (headless Chrome on an Apple M5) done: the 60 Hz refresh was met up to 1,000 candles, JS update about 3 ms at 1,000 (headroom unknown, GPU not measured); **phone not done** (needs a device).

### Tuning notes for the owner

- At 1,000 candles in the whole-lake view the glows saturate into a bright wash. Consider dimming or shrinking far glows as density rises.
- Timing and intensity of the moments (ripple, swell, expiry) were set by reasoning and screenshots, not by feel.
- Newsreader has not been compared with another serif on a phone.
- The Korean mock stories were written by Claude and should be read by a native speaker.

### Not done in M1, by design

Backend, persistence, real moderation, sound, screen-reader testing.

## 3D track: Stage 1 built, phone gate pending

Requirements: `VISUAL-3D.md`. Stage 1 (Three.js engine behind `?engine=3d`: orbit camera, water shader, 1,000 instanced candles) is built on branch `3d-stage1`; PixiJS stays the default. Desktop numbers are in `PERF-3D-S1.md`. **Owner action:** run the phone procedure there and report the numbers; the Stage 2 plan depends on them.

Stage 2 gaps already known: ignite, support, expire and delete animations (candles appear and vanish instantly in 3D), the second emotion cue, own-candle ripple, selection ring, tree and reed detail, removing `pixi.js`.

## Next: M2, backend foundation

Prerequisites that need a product decision first:

- [ ] Candle placement: does the client send a view hint? (D10)
- [ ] Crisis-support resources: which regions and languages, who maintains them.
- [ ] Retention: how long an expired, non-preserved story stays before hard deletion (proposed: hidden at once, deleted after a 24 hour grace period).
- [ ] Reports: how many distinct reports hide a candle (proposed: 3) and how an operator reviews them.
- [ ] Limits: active candles per guest (proposed: 3), rate-limit numbers, guest creation limits per IP.
- [ ] Write `docs/PRODUCT.md` and `docs/ARCHITECTURE.md` (not part of M1).

M2 scope: FastAPI, PostgreSQL, SQLAlchemy, Alembic, guest identity, configuration, local Docker environment.

## Later

- M3 core business logic (create, support with transactions and unique constraints, expiry by `expires_at`, ownership, reporting)
- M4 real-time (SSE with an in-memory event manager, snapshot sync, reconnect)
- M5 reliability and security (concurrency tests, rate limiting, moderation, retention)
- M6 deployment (Docker Compose, Caddy, EC2 docs, off-host backups with a restore check)

Phases 2 to 5 (stars, constellations, nebulae, galaxy) stay out of scope until Phase 1 is stable.
