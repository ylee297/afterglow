# M1 Visual Prototype Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A frontend-only, mock-data prototype of the Afterglow lake that lets the owner judge the emotional and visual experience and records measured rendering performance at 50 / 100 / 500 / 1,000 candles.

**Architecture:** A framework-free PixiJS engine (`src/engine/`) owns the canvas, camera, scene layers and animation loop. React owns only DOM UI (menu, forms, detail panel, candle list) and talks to the engine through a small imperative API plus callbacks, never per frame. Pure logic (lifetime curve, depth, camera math, flicker, tier governor, i18n helpers, mock generation) lives in small modules with Vitest tests; rendering is verified by eye and by the measurement harness.

**Tech Stack:** Vite, React, TypeScript, pixi.js v8, plain CSS, Vitest. Self-hosted fonts via `@fontsource` packages. No other runtime dependencies.

**Spec:** `docs/VISUAL.md` (visual source of truth). Product rules come from the project brief: Phase 1 only, no backend in M1.

## Global Constraints

- Frontend only. No backend, no network calls, no `fetch`/`EventSource` in M1 (mock modules stand in, with the same data shapes the API will use).
- Allowed runtime dependencies: `react`, `react-dom`, `pixi.js`, and font packages. Allowed dev dependencies: Vite and its React plugin, TypeScript, Vitest. Anything else needs a discussion with the owner first (no Zustand, Redux, TanStack Query, GSAP, Framer Motion, i18n libraries, CSS frameworks, router).
- Keep the engine separate from React's render lifecycle: no React state updates per animation frame; `engine/` must not import `react`.
- Default language English; multi-language from the start; no user-facing string baked into canvas or hard-coded in components.
- Story limit: 280 user-perceived characters (grapheme clusters via `Intl.Segmenter`).
- Candle rules shown in the UI: 24 h initial life, +1 h per support, 7 d maximum (constants in one place, `src/engine/tokens.ts`).
- Emotion palette and scene colors, depth curve, lifetime curve (`heightFrac = 0.12 + 0.88 * sqrt(remaining / 7d)`), zoom range 0.5–3.0, world 4000 × 2400 are taken verbatim from `docs/VISUAL.md` and are tunable starting values.
- Before writing PixiJS code in any task, open the matching files in `.agents/skills/pixijs/references/` (the installed `pixijs` skill requires it). Vite does not type-check: run `npx tsc --noEmit` from `frontend/` before declaring a task done.
- Source code, comments and docs in English. Performance numbers are only recorded from actual measurements, with device, browser and tier noted.
- Git: the project is not yet a repository. Task 0 asks the owner before `git init`. Commit steps below apply only once that is approved; commit only when the owner has said commits are wanted.
- Do not build backend-shaped abstractions (no repositories, no API client, no state store). Mock data is plain modules.

## Review Focus

Failure modes the brief implies that no single task's happy-path tests cover. Each has a test or manual check in the task named.

1. **Lifetime extremes and clock skew** (Task 1): `expiresAt` in the past, exactly now, more than 7 days ahead, or `NaN`; a client clock minutes off the server. Expected: height stays within [0.12, 1], no NaN, an expired candle is never drawn lit.
2. **Story text edge cases** (Task 9): emoji with ZWJ sequences, combining marks, Korean, `\r\n`, whitespace-only, exactly 280 vs 281 characters. Expected: counted as the person would count them; whitespace-only is rejected as empty.
3. **Hidden tab and resize** (Tasks 3, 5): returning to a tab after minutes, rotating a phone, changing devicePixelRatio, React StrictMode double mount. Expected: no animation jump, no duplicate canvas, no leaked ticker or listeners, canvas resizes without losing the camera position.
4. **Empty and bursty lakes** (Tasks 5, 8): zero candles, 200 candles added in one frame, the same candle supported ten times in a second, many candles at nearly the same spot. Expected: calm empty scene, effects coalesced, nothing overlapping into an unreadable blob (mock placement keeps minimum spacing).
5. **Unsupported graphics** (Task 3): WebGL unavailable or context lost. Expected: a plain, translated message instead of a blank page, and recovery or a reload hint after context loss.

---

## File Structure

```
afterglow/
├── .gitignore
└── frontend/
    ├── index.html
    ├── package.json, tsconfig*.json, vite.config.ts
    └── src/
        ├── main.tsx, App.tsx
        ├── types/candle.ts            # Emotion, CandleSummary, CandleDetail
        ├── engine/
        │   ├── tokens.ts              # palette, world size, curves, timings, tiers
        │   ├── lifetime.ts            # remainingMs, heightFraction
        │   ├── depth.ts               # depthScale, depthHaze
        │   ├── clock.ts               # ServerClock
        │   ├── camera.ts              # Camera (pure math, no Pixi)
        │   ├── flame.ts               # flicker(), wind
        │   ├── frameStats.ts          # FrameStats (p50/p95/fps)
        │   ├── tierGovernor.ts        # TierGovernor
        │   ├── textures.ts            # procedural texture baking
        │   ├── layers/                # sky.ts stars.ts shore.ts water.ts fog.ts
        │   ├── candles/               # candleLayer.ts (pool, LOD, cull), candleSprites.ts
        │   ├── effects.ts             # ripples, motes, smoke, fireflies
        │   ├── input.ts               # pointer, wheel, pinch, keyboard
        │   └── engine.ts              # Engine facade
        ├── mock/                      # rng.ts, candles.ts, stories.ts, simulator.ts
        ├── i18n/                      # index.ts, text.ts, en.ts, ko.ts
        ├── components/                # LightButton, CandleForm, CandleDetail, CandleList, Menu, ZoomControls, PerfOverlay
        ├── hooks/                     # useEngine.ts, useReducedMotion.ts
        ├── styles/                    # global.css
        └── **/*.test.ts               # beside the modules they test
docs/
├── VISUAL.md (exists)
├── PERF-M1.md (Task 13)
├── DECISIONS.md, ROADMAP.md (Task 13)
CLAUDE.md, README.md (Task 13)
```

Tests are co-located with pure modules. There are no rendering unit tests (jsdom has no WebGL); rendering is checked by the visual checkpoints and the measurement harness.

---

### Task 0: Project bootstrap

**Files:**
- Create: `.gitignore`, `frontend/` (Vite React-TS scaffold), `frontend/vitest` config in `vite.config.ts`
- Modify: `frontend/package.json` (scripts), `frontend/index.html` (title, `lang`)

**Interfaces:**
- Produces: `npm run dev`, `npm run build`, `npm test` (Vitest, run-once), `npm run typecheck` (`tsc --noEmit`), all from `frontend/`.

- [ ] **Step 1: Ask the owner whether to `git init` now and whether `.agents/skills/` should be committed.** Recommendation: yes to both, so the skills travel with the repo. Do nothing git-related until answered.
- [ ] **Step 2: Scaffold** with `npm create vite@latest frontend -- --template react-ts`, then remove template demo assets, counter code and default CSS.
- [ ] **Step 3: Install** `pixi.js`; dev: `vitest`. Record the installed `pixi.js` version in the commit message or DECISIONS draft.
- [ ] **Step 4: Add scripts** `test` (`vitest run`), `typecheck` (`tsc --noEmit -p tsconfig.app.json`), and confirm `dev`, `build` exist. Set `lang="en"` and title "Afterglow" in `index.html`.
- [ ] **Step 5: Write a trivial test** `src/smoke.test.ts` asserting `1 + 1 === 2`; run `npm test` and expect 1 passed; then delete it once Task 1 adds real tests.
- [ ] **Step 6: Verify** `npm run build` and `npm run typecheck` exit 0.
- [ ] **Step 7: Commit** (if approved): `bootstrap frontend with vite react ts, pixi, vitest`.

### Task 1: Types, tokens and pure core math

**Files:**
- Create: `src/types/candle.ts`, `src/engine/tokens.ts`, `src/engine/lifetime.ts`, `src/engine/depth.ts`, `src/engine/clock.ts`, `src/engine/contrast.ts`
- Test: `src/engine/lifetime.test.ts`, `depth.test.ts`, `clock.test.ts`, `contrast.test.ts`

**Interfaces:**
- Produces:
  - `type Emotion = 'peace'|'hope'|'love'|'comfort'|'remembrance'|'healing'|'gratitude'`
  - `interface CandleSummary { id: string; x: number; y: number; emotion: Emotion; createdAt: number; expiresAt: number; supportCount: number }` (epoch ms; slim, no story text; `createdAt` backs the 7-day cap and the newest-first list)
  - `interface CandleDetail extends CandleSummary { content: string; mine: boolean; supportedByMe: boolean; preserveAsStar: boolean }`
  - `tokens.ts`: `WORLD = {width:4000,height:2400}`, `MAX_LIFE_MS`, `INITIAL_LIFE_MS`, `SUPPORT_EXTENSION_MS`, `PALETTE` (scene colors), `EMOTION_COLORS: Record<Emotion, number>` (hex ints), `ZOOM = {min:0.5,max:3,margin:200}`, `TIERS: Record<Tier, TierSettings>`, `type Tier = 'high'|'medium'|'low'`
  - `remainingMs(expiresAt: number, now: number): number`; `heightFraction(remaining: number): number`
  - `depthScale(y: number, worldHeight: number): number`; `depthHaze(y: number, worldHeight: number): number`
  - `class ServerClock { constructor(offsetMs?: number); now(): number; sync(serverTimeMs: number, receivedAtMs: number): void }`
  - `contrastRatio(fgHex: string, bgHex: string): number`; `compositeOver(fgHex: string, alpha: number, bgHex: string): string`

- [ ] **Step 1: Write failing tests** with these assertions:
  - `heightFraction(0)` is `0.12`; `heightFraction(MAX_LIFE_MS)` is `1`; `heightFraction(24h)` ≈ `0.4527` (3 decimals); `heightFraction(1h)` ≈ `0.1879`; values above 7 d clamp to `1`; negative and `NaN` return `0.12`.
  - `remainingMs(now - 1, now)` is `0` (never negative); `remainingMs(now + 5, now)` is `5`.
  - `depthScale(0, 2400)` is `0.35`, `depthScale(2400, 2400)` is `1.0`, midpoint `0.675`, out-of-range `y` clamps; `depthHaze(0, 2400)` is `0.65`, `depthHaze(2400, 2400)` is `0`.
  - `ServerClock`: with `sync(serverTime = local + 90_000, received = local)`, `now()` is about 90 s ahead of the local time (inject a time source in the constructor options or stub `Date.now`).
  - `contrastRatio('#FFFFFF','#000000')` is `21`. Text colors (`Starlight`, the meta text color) composited with the panel scrim (`Zenith` at 80%) over the *brightest* scene color (`Candlelight`) each have contrast `>= 4.5`.
- [ ] **Step 2: Run** `npm test` and confirm the new tests fail (modules missing).
- [ ] **Step 3: Implement** the modules above. `heightFraction` uses the curve in Global Constraints; token values are copied from `docs/VISUAL.md` §5 (scene palette, emotion colors) and §3.1/§3.3 (world, zoom). Add a `META_TEXT` color token chosen to pass the contrast test.
- [ ] **Step 4: Run** `npm test`; all pass. If the contrast test fails, change the token (not the threshold) and note the final value in `docs/VISUAL.md` §5.
- [ ] **Step 5: Commit** (if approved): `add candle types, tokens and pure lifetime/depth/clock/contrast math`.

### Task 2: Camera (pure math)

**Files:**
- Create: `src/engine/camera.ts`
- Test: `src/engine/camera.test.ts`

**Interfaces:**
- Consumes: `WORLD`, `ZOOM` from `tokens.ts`.
- Produces: `class Camera` with
  - `constructor(opts: { world: {width:number;height:number}; viewport: {width:number;height:number}; minZoom: number; maxZoom: number; margin: number })`
  - state `x`, `y` (world point at screen center), `zoom`
  - `setViewport(w: number, h: number): void` (keeps the world point at center fixed, re-clamps)
  - `panBy(dxScreen: number, dyScreen: number): void`; `zoomAt(factor: number, screenX: number, screenY: number): void`; `fling(vxScreenPerMs: number, vyScreenPerMs: number): void`
  - `focusOn(wx: number, wy: number, opts?: { zoom?: number; durationMs?: number; instant?: boolean }): void`
  - `update(dtMs: number): void` (inertia decay and focus tween)
  - `screenToWorld(sx: number, sy: number): {x:number;y:number}`; `worldToScreen(wx: number, wy: number): {x:number;y:number}`; `visibleRect(): {x:number;y:number;width:number;height:number}`; `readonly effectiveMinZoom: number`

- [ ] **Step 1: Write failing tests:**
  - `zoomAt` keeps the world point under the cursor fixed (difference `< 1e-6`) for several cursor positions.
  - Zoom clamps to `[effectiveMinZoom, 3]`.
  - `effectiveMinZoom` is `0.5` for a 1920 × 1080 viewport and rises to about `0.68` for a 3000 × 2000 viewport (the visible rect may not exceed the world plus margins).
  - Panning far beyond an edge leaves the visible rect no more than `margin` outside the world, on every side.
  - After `fling` and 2,000 ms of `update(16)` steps the camera is at rest (position unchanged between consecutive steps) and inside bounds.
  - `focusOn(wx, wy, {durationMs: 800})` reaches the (clamped) target at 800 ms, never overshoots it by more than 2%, and is monotonic in progress; `instant: true` jumps in one call.
  - `setViewport` keeps the center world point unchanged.
- [ ] **Step 2: Run** the tests; confirm they fail.
- [ ] **Step 3: Implement** `Camera`. Inertia: exponential velocity decay with about a 600 ms time constant. Focus tween: ease-in-out cubic over `durationMs` (default 800), interrupted by any `panBy`/`zoomAt`.
- [ ] **Step 4: Run** the tests; all pass; `npm run typecheck`.
- [ ] **Step 5: Commit** (if approved): `add camera math with clamping, inertia and focus tween`.

### Task 3: Engine shell and React host

**Files:**
- Create: `src/engine/engine.ts`, `src/hooks/useEngine.ts`, `src/App.tsx`, `src/main.tsx`, `src/styles/global.css`
- Read first: `.agents/skills/pixijs/references/application.md`, `ticker.md`, `create.md`, `environments.md`

**Interfaces:**
- Consumes: `Camera`, `ServerClock`, `TIERS`.
- Produces:
  - `interface EngineEvents { onSelect(id: string | null): void; onExpire(id: string): void; onTierChange(tier: Tier): void }`
  - `class Engine { static create(host: HTMLElement, opts: { events: EngineEvents; clock: ServerClock; reducedMotion: boolean; tier?: Tier }): Promise<Engine>; destroy(): void; setReducedMotion(on: boolean): void; setTier(t: Tier): void }`
  - `useEngine(hostRef, opts): { engine: Engine | null; error: 'webgl' | null }`
  - Engine owns a root `world` container (render group) transformed by the camera, and a single update loop `update(dtMs)` called from the ticker, with `dtMs` clamped to at most 100.

- [ ] **Step 1: Implement `Engine.create`**: `new Application()` then `await app.init({...})` inside the async function (no top-level await; Vite production builds fail on it for older versions). Options: `resizeTo: host`, `antialias` per tier, `resolution` = `min(devicePixelRatio, tier cap)`, `autoDensity: true`, dark background from `PALETTE.zenith`. Append `app.canvas` to the host with `aria-hidden="true"`.
- [ ] **Step 2: Resize handling** via the renderer's `resize` event (not a window listener), calling `camera.setViewport`. Verify rotating a phone viewport (browser devtools device mode) keeps the same world point centered.
- [ ] **Step 3: Frame loop**: ticker callback uses the `Ticker` argument, clamps `deltaMS` to 100, steps the camera, applies its transform to `world`. Rendering pauses when the tab is hidden (default rAF behavior; confirm).
- [ ] **Step 4: `destroy`** removes the ticker callback, input listeners (added in Task 7), the canvas, and calls `app.destroy` with the options that release GPU resources.
- [ ] **Step 5: `useEngine`** must be safe under React StrictMode: if the effect is cleaned up before `Engine.create` resolves, destroy the engine as soon as it resolves and never attach its canvas. Verify in dev: exactly one `<canvas>` exists after mount and after hot reload; no console warnings.
- [ ] **Step 6: WebGL failure path**: if `create` rejects, return `error: 'webgl'`; `App` shows a translated plain message (strings from Task 9; use an English placeholder until then). Handle `webglcontextlost` by showing the same message with a reload hint.
- [ ] **Step 7: Verify** `npm run dev`: a full-screen dark navy canvas, no console errors; resize the window and see the canvas follow; `npm run build` and `npm run typecheck` pass.
- [ ] **Step 8: Commit** (if approved): `add engine shell, camera wiring and strict-mode-safe react host`.

### Task 4: Static atmosphere — sky, stars, shore, water, fog

**Files:**
- Create: `src/engine/textures.ts`, `src/engine/layers/sky.ts`, `stars.ts`, `shore.ts`, `water.ts`, `fog.ts`
- Modify: `src/engine/engine.ts` (add layers in the stack order of `docs/VISUAL.md` §4)
- Read first: `scene-graphics.md`, `scene-sprite.md`, `blend-modes.md`, `scene-core-concepts/render-groups.md`

**Interfaces:**
- Consumes: `PALETTE`, `WORLD`, camera transform.
- Produces: `bakeTextures(renderer: Renderer): BakedTextures` (sky gradient, star field, glow disc, ripple tile, fog puff, shore silhouettes), and layer classes each with `container: Container` and `update(dtMs: number, reducedMotion: boolean): void`.

- [ ] **Step 1: Bake textures procedurally** (Graphics drawn once, then `generateTexture`): sky vertical gradient, starfield, a soft white radial glow disc (shared later by all candles), a tiling ripple texture, a fog puff, shore silhouettes. No image files.
- [ ] **Step 2: Build layers 0–4 and 9** per VISUAL.md §4 with parallax factors from §3.2: sky ~0.15, stars ~0.15 (about 20 twinkling sprites with random phase), shore ~0.4, water at 1.0 (two tiling ripple layers drifting at different speeds, very low alpha, additive), foreground fog ~1.2 plus edge vignette. The shore ring bounds the lake on all sides; fog thickens toward the shore.
- [ ] **Step 3: Reduced-motion / calm**: layers' `update` freezes drift and twinkle when `reducedMotion` is true.
- [ ] **Step 4: Verify** in the browser: the scene reads as a night lake with no candles; panning with a temporary debug drag (removed in Task 7) shows parallax; frame time stays smooth on the owner's desktop.
- [ ] **Step 5: Visual checkpoint A (owner review).** Stop and ask the owner to run `npm run dev` and judge mood: palette, depth, fog, water motion. Adjust `tokens.ts` values per feedback before continuing. This gate matters more than any later task.
- [ ] **Step 6: Commit** (if approved): `add procedural night-lake atmosphere layers`.

### Task 5: Candles — mock data, flame math and rendering

**Files:**
- Create: `src/mock/rng.ts`, `src/mock/candles.ts`, `src/engine/flame.ts`, `src/engine/candles/candleSprites.ts`, `src/engine/candles/candleLayer.ts`
- Modify: `src/engine/engine.ts` (`setCandles`, candle layers 5–8)
- Test: `src/mock/candles.test.ts`, `src/engine/flame.test.ts`
- Read first: `scene-container.md`, `scene-particle-container.md`, `performance.md`, `blend-modes.md`

**Interfaces:**
- Consumes: Task 1 modules, `bakeTextures` glow disc, `Camera.visibleRect`.
- Produces:
  - `createRng(seed: number): () => number` (deterministic, 0 ≤ r < 1)
  - `generateCandles(count: number, seed: number, now: number): CandleSummary[]` (positions inside the lake with margin 150 and minimum spacing 40 units; `createdAt` in the past, `expiresAt` between 20 min and 7 d from `now` and never later than `createdAt + 7 d`, skewed toward 24 h; emotions weighted evenly)
  - `flicker(tSec: number, phase: number, wind: number, amp?: number): { scaleY: number; skewX: number; alpha: number }`
  - `Engine.setCandles(list: CandleSummary[]): void`; candle layer keeps a pool, per-candle state `{id, summary, phase, bobPhase}`, and exposes `getCandleAt(wx, wy, radiusWorld): string | null` for Task 7

- [ ] **Step 1: Write failing tests:**
  - `generateCandles(1000, 42, now)` returns 1,000 items, all inside `[150, 4000-150] × [150, 2400-150]`, every pair at least 40 units apart; same seed gives identical output; different seeds differ; `generateCandles(0, 1, now)` is `[]`.
  - `flicker`: for `t` in `[0, 120]` step `1/60`, any phase and `wind` in `[-1, 1]`: `scaleY ∈ [0.88, 1.12]`, `alpha ∈ [0.85, 1]`, `|skewX| ≤ 0.12 + 0.15·|wind|`; two different phases differ at the same `t`; same inputs give the same output; `amp = 0` returns exactly `{1, 0, 1}` (used for calm mode).
- [ ] **Step 2: Run** tests; confirm they fail.
- [ ] **Step 3: Implement** `createRng` (small seeded PRNG), `generateCandles` (jittered grid with spacing check), `flicker` (sum of 2–3 incommensurate sines plus smoothed term, scaled by `amp`).
- [ ] **Step 4: Run** tests; pass.
- [ ] **Step 5: Implement candle rendering** per VISUAL.md §4 and §6: separate layers for reflections (additive), bodies (normal, sorted by `y`, re-sorted only when positions change by more than a threshold), glows and flames (additive), all sharing baked textures and using `tint` for emotion color. Height from `heightFraction(remainingMs(expiresAt, clock.now()))`, recomputed about once per second and eased. Depth scale and haze from `depthScale`/`depthHaze`. Bob and drift (a few px, 6–12 s periods, soft bounce at the shore). One shared slow wind value. LOD tiers per §3.4 using on-screen candle height; culling to `camera.visibleRect()` plus a margin. Expired candles (`remaining ≤ 0`) are not drawn lit.
- [ ] **Step 6: Temporary dev wiring**: `App` calls `engine.setCandles(generateCandles(100, 1, now))` (replaced by the `?count=` logic in Task 6).
- [ ] **Step 7: Verify** in the browser: candles at three zoom levels show the three LOD tiers without visible popping; flames do not pulse in unison; far candles are smaller and hazier; with `setCandles([])` the lake renders calmly with no errors.
- [ ] **Step 8: Visual checkpoint B (owner review).** Ask the owner to judge the candle and its glow and reflection. Tune `tokens.ts`/flame amplitude per feedback.
- [ ] **Step 9: Commit** (if approved): `render mock candles with lod, culling, flicker and reflections`.

### Task 6: Measurement harness

**Files:**
- Create: `src/engine/frameStats.ts`, `src/components/PerfOverlay.tsx`
- Modify: `src/App.tsx` (`?count=` and `?perf=1` query parameters), `src/engine/engine.ts` (`getStats()`)
- Test: `src/engine/frameStats.test.ts`

**Interfaces:**
- Produces: `class FrameStats { constructor(capacity?: number); push(frameMs: number): void; p50(): number; p95(): number; fps(): number; reset(): void }`; `Engine.getStats(): { fps: number; p50: number; p95: number; candles: number; tier: Tier; resolution: number }`.

- [ ] **Step 1: Write failing tests:** pushing 1..100 gives `p50() === 50` and `p95() === 95` (nearest-rank); the ring buffer keeps only the last `capacity` samples (push 300 into capacity 120, `p50` reflects the last 120); `fps()` of constant 16.67 ms is about 60; empty stats return 0 without throwing.
- [ ] **Step 2: Run** tests; confirm failure; **implement** `FrameStats`; run tests; pass.
- [ ] **Step 3: Wire** the engine ticker to push the real frame time into `FrameStats` (not the clamped dt), and expose `getStats()`.
- [ ] **Step 4: `?count=` parameter**: accepts 50, 100, 500, 1000 (any positive integer up to 2000, otherwise 100); `?perf=1` shows the overlay (fps, p50/p95, candle count, tier, resolution). Overlay refreshes its DOM text about twice per second, outside React state if needed.
- [ ] **Step 5: Draw calls**: show a draw-call count only if the pixijs skill's references document a supported way to read it; otherwise omit it and note in `docs/PERF-M1.md` that draw calls were inspected with browser GPU tooling.
- [ ] **Step 6: Take an early baseline** at 100 and 1,000 candles on the owner's desktop and write the raw numbers in a scratch note. If 1,000 is far from smooth, report to the owner now, before Tasks 7–12 add cost.
- [ ] **Step 7: Commit** (if approved): `add frame stats, perf overlay and count query parameter`.

### Task 7: Input, selection and camera control

**Files:**
- Create: `src/engine/input.ts`
- Modify: `src/engine/engine.ts` (`selectCandle`, `zoomBy`, `panBy`, hit testing, selection dimming), `src/engine/candles/candleLayer.ts` (`getCandleAt`)
- Read first: `events.md`, `scene-core-concepts/` (hit testing, `eventMode`)

**Interfaces:**
- Consumes: `Camera`, `getCandleAt`.
- Produces: `Engine.selectCandle(id: string | null, opts?: { glide?: boolean }): void`; `Engine.zoomBy(factor: number): void`; `Engine.panBy(dxScreen: number, dyScreen: number): void`; `EngineEvents.onSelect` fires on tap, never after a drag.

- [ ] **Step 1: Pointer handling** with pointer events on the canvas, one code path for mouse and touch: drag pans, release flings with inertia, wheel and two-finger pinch zoom around the gesture center. Set `touch-action: none` on the canvas. A pointer move under 6 px counts as a tap.
- [ ] **Step 2: Tap selection**: `getCandleAt` uses a hit radius that is at least 22 px on screen regardless of zoom, so far candles are easy to tap; nearest candle wins. Tapping empty water deselects. Linear scan over candles is acceptable at 1,000.
- [ ] **Step 3: Keyboard on the canvas host**: arrow keys pan, `+`/`-` zoom, `Escape` deselects; the host is focusable with a visible warm focus ring.
- [ ] **Step 4: Selection feedback**: glide to the candle over about 800 ms (instant when reduced motion), brighten it, apply a soft vignette dim to the rest (no blur).
- [ ] **Step 5: Verify** manually with mouse, touch emulation, and a real phone: no click fires after a drag; pinch zooms about the fingers' midpoint; the camera never leaves the lake; selecting a far candle works.
- [ ] **Step 6: Commit** (if approved): `add pan, zoom, pinch, keyboard control and candle selection`.

### Task 8: Moments and ambient presence

**Files:**
- Create: `src/engine/effects.ts`, `src/mock/simulator.ts`
- Modify: `src/engine/engine.ts`, `src/engine/candles/candleLayer.ts`
- Read first: `scene-particle-container.md`, `ticker.md`, `performance.md` (pooling)

**Interfaces:**
- Consumes: candle layer, `ParticleContainer` layer 8.
- Produces:
  - `Engine.addCandle(c: CandleSummary, opts?: { own?: boolean }): void` (ignite; own candles glide the camera)
  - `Engine.updateCandle(id: string, patch: Partial<Pick<CandleSummary, 'expiresAt' | 'supportCount'>>, cause: 'own' | 'other'): void` (support swell, ripple, height ease; an own support also sends a mote from the screen edge)
  - `Engine.removeCandle(id: string, reason: 'expired' | 'deleted'): void`
  - Engine checks expiry about once per second and calls `removeCandle(id, 'expired')` then `events.onExpire(id)`
  - `startSimulator(engine: Pick<Engine, 'addCandle' | 'updateCandle' | 'removeCandle'>, opts: { clock: ServerClock; seed: number; ratePerMin: number }): () => void` (returns stop)

- [ ] **Step 1: Effects pool**: ripple (expanding ellipse), mote, smoke wisp, firefly; pooled objects, hard caps per tier, additive blend. Moment timings from VISUAL.md §7.2.
- [ ] **Step 2: Implement the six moments** (ignite, own support, other's support, new candle from afar, expire, delete/hide) with the timings and easing in VISUAL.md §7.2. Calm/reduced-motion variants: no camera glide (cross-fade), no travelling mote, glow change only.
- [ ] **Step 3: Coalescing**: at most 3 new-candle and 3 swell effects start per second; excess candles appear without an effect; repeated supports on one candle within 1 s merge into one swell. The candle's height easing still applies.
- [ ] **Step 4: Simulator** emits plausible presence in dev only (`?sim=1` or on by default in dev): new candles appear in the distance, others support random candles, occasionally one is deleted. It must not touch the candle the user selected and must be fully stoppable.
- [ ] **Step 5: Verify**: add 200 candles in one frame and confirm no hitch spike beyond the overlay's p95 target set in the checkpoint; empty-lake start then first candle ignites correctly; expire a candle by setting its `expiresAt` to now + 3 s and watch the sequence; hide the tab for two minutes, return, and confirm no jump or burst of effects.
- [ ] **Step 6: Visual checkpoint C (owner review).** The moments are where the emotional tone lives; adjust durations and intensity with the owner.
- [ ] **Step 7: Commit** (if approved): `add ignite, support, expire and delete moments with mock presence simulator`.

### Task 9: i18n and the DOM interface shell

**Files:**
- Create: `src/i18n/index.ts`, `src/i18n/text.ts`, `src/i18n/en.ts`, `src/i18n/ko.ts`, `src/mock/stories.ts`, `src/components/LightButton.tsx`, `ZoomControls.tsx`, `Menu.tsx`, `CandleDetail.tsx`
- Modify: `src/App.tsx`, `src/styles/global.css`, `package.json` (font packages)
- Test: `src/i18n/text.test.ts`, `src/i18n/index.test.ts`, `src/mock/stories.test.ts`

**Interfaces:**
- Produces:
  - `type Locale = 'en' | 'ko'`; `detectLocale(): Locale` (stored choice, then `navigator.languages`, else `en`); `setLocale(l: Locale): void`; `t(key: MessageKey, params?: Record<string, string | number>): string` (falls back to English for a missing key)
  - `formatDuration(ms: number, locale: Locale): string` (days when ≥ 48 h, else hours when ≥ 1 h, else minutes with a minimum of 1; empty string for ≤ 0)
  - `graphemeCount(s: string): number`; `MAX_STORY_GRAPHEMES = 280`; `validateStory(s: string): { ok: true; text: string } | { ok: false; reason: 'empty' | 'tooLong' }`
  - `getStory(id: string, locale: Locale): string` (deterministic mapping from candle id to a mock story)

- [ ] **Step 1: Write failing tests:**
  - `graphemeCount('👨‍👩‍👧‍👦')` is `1`; `graphemeCount('한국어')` is `3`; `graphemeCount('e\u0301')` is `1`; `graphemeCount('a\r\nb')` is `3`.
  - `validateStory('a'.repeat(280))` ok, `'a'.repeat(281)` → `tooLong`; `'   \n  '` → `empty`; surrounding whitespace is trimmed from `text`; 280 family-emoji clusters is ok, 281 is `tooLong`.
  - `formatDuration(23 * 3600e3, 'en')` is `'23 hours'`; `49 * 3600e3` → `'2 days'`; `20 * 60e3` → `'20 minutes'`; `20e3` → `'1 minute'`; `0` and negatives → `''`; the `ko` result for 23 h contains `'시간'`.
  - `t` falls back to English when a Korean key is missing; both dictionaries have identical key sets (test iterates keys).
  - Every mock story in every language is non-empty and `≤ 280` graphemes; the story count is at least 24 per language.
- [ ] **Step 2: Run** tests; confirm failure.
- [ ] **Step 3: Implement** the i18n modules with plain TypeScript dictionaries and `Intl` (no library); implement `validateStory` using `Intl.Segmenter` with `granularity: 'grapheme'`. Write the stories carefully: gentle, believable, no real people, no method of self-harm, a mix across all seven emotions. Mark Korean text for the owner to review.
- [ ] **Step 4: Run** tests; pass.
- [ ] **Step 5: Fonts**: verify the license of `@fontsource-variable/newsreader` and the Korean Noto Serif package before adding them; load Latin first and Korean subsets by unicode-range so English users do not download Korean glyphs. Compare Newsreader with one alternative serif on the real story text on a phone; record the pick in `docs/DECISIONS.md` (Task 13). No third-party CDN.
- [ ] **Step 6: Build the shell** per VISUAL.md §8.1–§8.3: the **Light a candle** button (bottom center), `+`/`-` zoom, a corner **Menu** (language switch, about/privacy text, "my candles" placeholder), and **CandleDetail** (story text on a fading scrim, emotion name, remaining time updated about once a minute, **Add light** and **Report** actions backed by mock state). No cards, no borders; warm focus rings; text sizes per §9.2. The detail panel sits beside the candle on desktop and rises from the bottom on mobile.
- [ ] **Step 7: Wire** `onSelect` to open the panel and `Add light` to `engine.updateCandle(..., 'own')` with `min(expiresAt + SUPPORT_EXTENSION_MS, createdAt + MAX_LIFE_MS)`; mock state decides own/supported (cannot add light to your own candle; once per candle).
- [ ] **Step 8: Verify**: switch to Korean and confirm every visible string changes and layout holds; run `npm test`, `npm run typecheck`, `npm run build`.
- [ ] **Step 9: Commit** (if approved): `add i18n, fonts and dom interface shell`.

### Task 10: Light-a-candle form and own-candle flow

**Files:**
- Create: `src/components/CandleForm.tsx`
- Modify: `src/App.tsx`, `src/i18n/en.ts`, `ko.ts`, `src/components/Menu.tsx` (my candles list with delete)

**Interfaces:**
- Consumes: `validateStory`, `graphemeCount`, `Engine.addCandle`, `Engine.removeCandle`.
- Produces: mock "own candle" state kept in `App` (ids of own candles, preserve flag); `CandleDetail.mine` and delete wiring.

- [ ] **Step 1: Build the form** per VISUAL.md §8.1: textarea (counter appears only near the limit, e.g. from 240), seven emotion choices each showing a color and its name, a preservation checkbox with plain wording ("Keep this as a private star after it goes out. It is not shared publicly."), a short honest note on public visibility and retention, a static crisis-support line (placeholder text per locale, flagged as pending product decision), 16 px minimum input size.
- [ ] **Step 2: Submit** validates with `validateStory`, shows a plain error ("Write something first." / "That is over 280 characters.") without clearing the text, then creates a mock `CandleSummary` with `createdAt = now` and `expiresAt = now + INITIAL_LIFE_MS` and a position chosen near the current camera center (the owner decision in VISUAL.md §13.1 is pending; this is the client-hint behavior prototype) and calls `engine.addCandle(c, { own: true })`.
- [ ] **Step 3: Own-candle management**: "my candles" in the menu lists own candles; deleting asks for confirmation and calls `engine.removeCandle(id, 'deleted')`. Own candles show **Delete** in the detail panel instead of **Add light**.
- [ ] **Step 4: Verify**: light a candle with Korean text and with emoji, see the ignite moment and camera glide, support another candle, delete your own, reload (state resets because it is mock; that is expected and stated in the About text).
- [ ] **Step 5: Commit** (if approved): `add candle creation form and own-candle management`.

### Task 11: Accessibility and calm mode

**Files:**
- Create: `src/components/CandleList.tsx`, `src/hooks/useReducedMotion.ts`
- Modify: `src/components/Menu.tsx`, `src/App.tsx`, `src/engine/engine.ts`, `src/styles/global.css`
- Read first: `.agents/skills/accessibility/SKILL.md`, `.agents/skills/pixijs/references/accessibility.md`

**Interfaces:**
- Produces: `useReducedMotion(): boolean` (OS preference plus the menu's "calm" toggle, persisted locally); `CandleList` accepting `candles: CandleSummary[]`, `onChoose(id: string): void`.

- [ ] **Step 1: Candle list** as a real dialog opened from the menu: items show emotion name, remaining time and the first line of the story, ordered newest first (a second sort, nearest to view center, is optional). Choosing an item calls `engine.selectCandle(id, { glide: true })` and moves focus to the detail panel. The list renders only a bounded window (e.g. 100 items) with a "show more" control to avoid 1,000 DOM nodes.
- [ ] **Step 2: Reduced motion**: `useReducedMotion` drives `engine.setReducedMotion`. Behavior per VISUAL.md §10: jumps instead of glides, no drift, bob, fog or water motion, near-static flame glow, no travelling mote; candles still shorten.
- [ ] **Step 3: Focus and announcements**: focus is trapped inside the form and list dialogs and returns to the opener on close; one polite live region announces only the user's own actions ("Your candle is lit.", "Light added."); other people's events are never announced.
- [ ] **Step 4: Touch targets and contrast**: all controls at least 44 × 44 px; text contrast verified with Task 1's test (add any new text/background pair used here to that test).
- [ ] **Step 5: Verify** with the keyboard only: reach the menu, open the list, pick a candle, add light, delete your own, close dialogs with `Escape`; run the installed accessibility skill's manual checklist and record gaps; test in the browser with "prefers-reduced-motion" emulated.
- [ ] **Step 6: Commit** (if approved): `add candle list, calm mode and keyboard and screen reader support`.

### Task 12: Quality tier governor

**Files:**
- Create: `src/engine/tierGovernor.ts`
- Modify: `src/engine/engine.ts`, `src/engine/tokens.ts` (`TIERS` settings)
- Test: `src/engine/tierGovernor.test.ts`

**Interfaces:**
- Produces: `class TierGovernor { constructor(initial: Tier, opts?: { windowMs?: number; p95LimitMs?: number; cooldownMs?: number; minSamples?: number }); observe(frameMs: number, nowMs: number): Tier | null; readonly tier: Tier }` — returns the new tier when it drops, otherwise `null`; it never moves up automatically.

- [ ] **Step 1: Write failing tests** (defaults: window 3,000 ms, p95 limit 25 ms, cooldown 5,000 ms, at least 60 samples):
  - 16 ms frames for 10 s from `'high'` return `null` every time.
  - 40 ms frames for 3.5 s from `'high'` return `'medium'` once, then `null` during the cooldown.
  - Continued 40 ms frames after the cooldown return `'low'`; at `'low'` nothing further is returned.
  - A single 200 ms frame among 16 ms frames does not trigger a change.
  - After dropping, recovery to 16 ms does not move the tier back up.
- [ ] **Step 2: Run** tests; confirm failure; **implement**; run tests; pass.
- [ ] **Step 3: Implement `TIERS` settings** per VISUAL.md §11 (resolution cap, particle caps, reflections scope, fog and water motion rate, 30 fps cap on low) and `Engine.setTier` applying them live; feed the governor from the real frame times and fire `onTierChange`. Show the tier in the overlay.
- [ ] **Step 4: Verify** by throttling CPU/GPU in devtools at 1,000 candles: the tier drops, visuals simplify without a reload, and the scene stays recognisably the same lake.
- [ ] **Step 5: Commit** (if approved): `add automatic quality tier governor`.

### Task 13: Measurement run, documentation and handoff

**Files:**
- Create: `docs/PERF-M1.md`, `docs/DECISIONS.md`, `docs/ROADMAP.md`, `CLAUDE.md`, `README.md`
- Modify: `docs/VISUAL.md` (final tuned values, color-vision result, font decision)

**Interfaces:** none.

- [ ] **Step 1: Run the matrix** with `?perf=1&count=N` for N in 50, 100, 500, 1000 on the owner's desktop and at least one real phone (dev server reachable over the LAN with `--host`, or a production build served locally). For each: tier, resolution, fps, p50, p95 after 30 s of steady state, with and without the simulator. Record in `docs/PERF-M1.md` with device, OS, browser and date. Mark anything not measured as "not measured".
- [ ] **Step 2: Color-vision check** of the seven emotions with a simulator (browser devtools rendering emulation); record which pairs need a second cue.
- [ ] **Step 3: `docs/DECISIONS.md`** with lightweight records (context, problem, options, choice, trade-offs, when to revisit): engine separate from React; procedural textures instead of image assets; own i18n instead of a library; Vitest only for pure logic; font choice; tier governor never auto-upgrades; async SQLAlchemy recommendation carried over from Milestone 0 for M2.
- [ ] **Step 4: `docs/ROADMAP.md`** with M1 status, checklist from VISUAL.md §14, and M2 prerequisites (open product decisions: candle placement hint, crisis-resource regions, retention periods, report threshold).
- [ ] **Step 5: `CLAUDE.md`** (concise): vision, current phase, architecture principles and the banned-technology list from the brief, commands (`npm run dev|test|typecheck|build` in `frontend/`), conventions (engine does not import React; tokens in one file), the installed skills, and the note that the fastapi skill's `app.frontend()` and FastAPI Cloud guidance are not followed. **`README.md`**: overview, stack, local development, tests; deployment and backend sections are marked "not yet implemented".
- [ ] **Step 6: Final verification**: `npm test`, `npm run typecheck`, `npm run build` all pass from a clean `node_modules`; walk through the acceptance checklist in VISUAL.md §14 with the owner and mark each item with evidence.
- [ ] **Step 7: Commit** (if approved): `document m1 results and decisions`.

---

## Self-Review

- **Spec coverage:** every Milestone 1 bullet from the brief maps to a task: nighttime lake, reflections, glow (4, 5), floating candles and flames (5), camera pan/zoom (2, 7), selection and sample stories (7, 9), support animation (8, 9), creation interaction (8, 10), expiration animation (8), performance at 50/100/500/1,000 (6, 12, 13). VISUAL.md sections: §3 (2, 4, 5), §4 (4, 5), §5 (1), §6 (5), §7 (8), §8 (9, 10), §9 (9), §10 (11), §11 (6, 12), §12 (4), §14 (13). Open item carried: placement hint (Task 10 prototypes it, product decision pending).
- **Gaps knowingly left:** `docs/PRODUCT.md` and `docs/ARCHITECTURE.md` are not part of M1 and should be written before M2; sound is out of scope; the report action is mock-only.
- **Type consistency:** `CandleSummary`, `Tier`, `Camera`, `ServerClock`, `Engine` method names and `EngineEvents` are defined once (Tasks 1, 3, 7, 8) and referenced identically later; `getCandleAt` is defined in Task 5 and consumed in Task 7; `flicker`'s `amp` parameter is defined in Task 5 and used for calm mode in Tasks 8 and 11.
- **Proportion:** code appears only as signatures and test assertions; algorithms the signatures do not determine (jittered-grid placement, flicker sum of sines, inertia decay) are named, not written.
- **Risk in the plan itself:** Tasks 4, 5 and 8 end in subjective owner review; the plan expects iteration there and keeps tuning values in `tokens.ts` so changes are cheap.
