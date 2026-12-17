# Decision log

Lightweight records of significant decisions. Each one says what the situation was, what we chose, what it costs, and what would make us revisit it. Newest at the bottom.

## D1. The rendering engine is separate from React

- **Context.** The lake is a PixiJS scene with a per-frame update loop; the interface around it (forms, dialogs, lists) is ordinary React.
- **Problem.** Updating React state every animation frame would waste CPU and battery and make the scene stutter.
- **Options.** (a) PixiJS inside React components via a wrapper library. (b) A plain TypeScript `Engine` class that owns the canvas and loop, with React calling an imperative API and receiving callbacks.
- **Chosen.** (b). `src/engine/` never imports React. React calls `engine.addCandle`, `selectCandle`, and so on, and receives `onSelect`, `onExpire`, `onTierChange`, `onContextLost`. `useEngine` makes creation safe under React StrictMode.
- **Trade-offs.** Two mental models (imperative engine, declarative UI) and a small hand-written bridge. In return: no per-frame React work, and the engine is testable and reusable.
- **Revisit when.** The UI needs to react to engine state every frame (it does not today), or the bridge grows beyond a handful of methods.

## D2. Textures are generated in code, not shipped as images

- **Context.** The scene needs soft glows, flames, fog, ripples, stars and hills.
- **Problem.** Image assets mean a pipeline, a bundle cost, and a second place for the palette to live.
- **Chosen.** Gradients come from a 2D canvas (CSS colors carry alpha reliably; `FillGradient` stops rendered opaque in our tests), hard-edged shapes from `Graphics`, all baked once to textures at startup and shared. Emotion colors use `tint` on shared white textures.
- **Trade-offs.** The look is limited to what we can draw procedurally; startup does a small amount of work.
- **Revisit when.** Hand-made art is wanted (for example a richer shoreline). Then ship one compressed atlas.

## D3. A small hand-written i18n module instead of a library

- **Context.** English is the default, Korean is the second language, more are expected.
- **Problem.** About 100 strings, `Intl` already handles plurals, durations and segmentation.
- **Chosen.** Typed dictionaries (`en.ts` is the source of truth, `ko.ts` must have the same keys and placeholders, enforced by a test), `t()` with English fallback, `Intl` for durations, `Intl.Segmenter` for the 280-character rule.
- **Trade-offs.** No ICU message syntax, no lazy-loaded locale files.
- **Revisit when.** We need plural or gender rules inside sentences, many more languages, or lazy loading per language.

## D4. Vitest only for pure logic; rendering is checked in a real browser

- **Context.** WebGL cannot run in jsdom.
- **Chosen.** Unit tests for everything with logic (lifetime curve, camera, flame, tier governor, i18n, mock data, simulator, effect budget, gestures, hit testing, contrast). Rendering, input and accessibility are checked by scripted real-browser runs (headless Chrome driven over the DevTools Protocol) and by the `?perf=1` overlay. These scripts are scratch tools, not part of the repository.
- **Trade-offs.** No automated regression test for rendering; the scripted checks must be re-run by hand.
- **Revisit when.** Visual regressions start slipping through, or CI is introduced. A small Playwright suite would then pay for itself.

## D5. Fonts: Newsreader and Noto Serif KR, self-hosted

- **Chosen.** `@fontsource-variable/newsreader` and `@fontsource-variable/noto-serif-kr`, both OFL-1.1 (checked with `npm view`). They are bundled and served by us, never from a third-party CDN (that would send each visitor's IP elsewhere). Korean subsets are fetched only when Korean text is shown (verified).
- **Not done.** The planned comparison against a second serif on a real phone. Newsreader is a candidate until the owner has seen it on a phone.
- **Revisit when.** The owner prefers another face; changing it is one import and the font-family lines in `global.css`.

## D6. The quality tier only ever steps down

- **Chosen.** `TierGovernor` drops a tier when the 95th percentile frame time over 3 s exceeds 25 ms, waits 5 s between drops, never climbs back. The first tier comes from hardware hints (`hardwareConcurrency`, `deviceMemory`), which are unreliable on phones. `?tier=` and `?auto=0` override both for measurement.
- **Trade-offs.** A device that had a brief hiccup stays on a plainer tier until reload.
- **Revisit when.** Phone measurements show the thresholds are wrong, or real users get stuck on a lower tier unnecessarily.

## D7. Dialogs use the native `<dialog>` element

- **Chosen.** One `Sheet` component wraps `<dialog>.showModal()`: focus trap, inert background, Escape and focus restore come from the browser.
- **Trade-offs.** Depends on `<dialog>` support (all current browsers). Styling needed a few overrides.

## D8. Effects use pooled sprites, not ParticleContainer

- **Chosen.** Ripples, motes, smoke and fireflies are plain pooled sprites with a hard cap of `max(24, tier particle cap)`: 400 on high, 150 on medium, 24 on low. Ambient fireflies are 14 on high, 5 on medium and none on low. In practice only a handful of effects are alive at once.
- **Revisit when.** Measurements show the particle layer costs frame time, or particle counts grow by an order of magnitude.

## D9. The camera may look above the far shore

- **Chosen.** `ZOOM.marginTop` is 420 (the other sides 200), so the sky and stars fill part of the screen when you stand at the far shore. With a symmetric margin only a thin strip of sky was reachable.

## D10. Decisions carried to Milestone 2 (from Milestone 0)

These are recommendations, not yet implemented. Discuss before building.

- **Async SQLAlchemy 2.0 with asyncpg.** SSE connections are long-lived and the event manager runs on the same loop; a sync engine makes "publish after commit" awkward.
- **No `version` column on candles.** Event ordering comes from a server-wide sequence; support only ever moves `expires_at` forward, so there is nothing to lock optimistically.
- **`hidden_at timestamptz NULL` instead of `is_hidden`.** Same cost, and it records when.
- **No stored `color`.** It is derived from the emotion.
- **Server-assigned positions.** Open question: should the client send its view center as a hint so a new candle lights near where the person is looking? M1 prototypes this (`pickSpot`). It changes the API.
- **Idempotent support.** `PUT /api/candles/{id}/support` returns 200 with the current state on a repeat (no event), 403 for your own candle, 410 for an expired one, 404 for hidden or missing.
- **Snapshot and SSE race.** Connect SSE first and buffer events; fetch the snapshot with its sequence number; apply only newer events; a changed `boot_id` forces a fresh snapshot.
