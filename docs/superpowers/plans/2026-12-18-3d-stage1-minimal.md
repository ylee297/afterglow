# 3D Stage 1: Minimal Three.js Lake Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A second engine, `Engine3D`, renders the lake with Three.js (orbit camera, water shader, 1,000 instanced candles) behind the existing `Engine` API, selectable with `?engine=3d`, and is measured on a phone as the stage gate.

**Architecture:** New folder `frontend/src/engine3d/`. M1's PixiJS engine stays untouched and remains the default until Stage 2, so nothing regresses. Both engines satisfy one TypeScript interface (`LakeEngine`) that the React side uses. The 3D chunk is loaded with dynamic `import()` only when `?engine=3d`. Pure logic (orbit camera, picking, instance packing) is test-first; rendering is verified in a real headless Chrome.

**Tech Stack:** `three` (one new dependency, approved in `docs/VISUAL-3D.md`), TypeScript strict, Vitest, existing scratch CDP scripts.

**Spec:** `docs/VISUAL-3D.md` (R-CAM, R-W, R-WA, R-C, R-P). Read the matching `.agents/skills/threejs-*` skill before each rendering task. Ignore the skills' R3F, CDN and WebGPU/TSL parts.

## Global Constraints

- `engine3d/` never imports React. React never updates per frame (CLAUDE.md).
- `erasableSyntaxOnly`: no enums, no constructor parameter properties.
- Product constants live in `engine/tokens.ts`; add 3D constants to a new `engine3d/tokens3d.ts`. User-facing text goes through `t()`; none is added in Stage 1.
- WebGL2 only. No post-processing, no real-time planar reflection, no per-candle lights.
- World mapping: 1 world px = 0.1 scene unit. Lake plane is XZ at y=0; M1 `(x, y)` becomes scene `(x*0.1, 0, y*0.1)`.
- Camera elevation 8° to 80° (`ELEVATION_MIN_DEG`, `ELEVATION_MAX_DEG`). Touch: one finger rotates, two fingers pinch and pan.
- Never claim an unmeasured performance number. Say what was and was not tested.
- Do not deploy or incur cost. Commit locally on a feature branch `3d-stage1` cut from `main`; do not push.

## Review Focus

- Context lost and restored: must raise `onContextLost` / `onContextRestored` and rebuild GPU resources, not leave a black canvas.
- `destroy()` during async creation (React StrictMode double mount): no leaked canvas, renderer or listeners.
- 0 candles, then 1,000, then 0 again: instance count and picking stay consistent after swap-removal.
- A candle removed while selected: selection clears once and `onSelect(null)` fires once.
- Expired candle at load or during burn-out: never lit, never pickable (same rule as M1 `dropExpired`).
- Camera at both elevation limits and at max distance: no flip, no NaN, no view below the water.
- Pointer drag that ends outside the canvas, and a touch that becomes a pinch mid-gesture: no stuck drag state.
- Hidden tab resuming after minutes: frame step clamped to 100 ms.

---

### Task 1: Interface, dependency and lazy engine selection

**Files:**
- Create: `frontend/src/engine/api.ts`, `frontend/src/engine/createEngine.ts`
- Modify: `frontend/package.json`, `frontend/src/engine/engine.ts`, `frontend/src/hooks/useEngine.ts`, `frontend/src/perf/params.ts`, `frontend/src/perf/params.test.ts`, `README.md`

**Interfaces:**
- Produces `export interface LakeEngine` in `engine/api.ts` with exactly the public members of `Engine` that React and the overlay use today: `canvas`, `currentTier`, `isReducedMotion`, `lastFrameDurationMs`, `resolution`, `candleCount`, `selected`, `setCandles`, `addCandle`, `updateCandle`, `removeCandle`, `selectCandle`, `zoomBy`, `panBy`, `getCandle`, `getAllCandles`, `getCandlePositions`, `getStats`, `resetStats`, `setReducedMotion`, `setTier`, `destroy`. `EngineEvents` and `EngineOptions` move to `api.ts` and are re-exported from `engine.ts`. `class Engine implements LakeEngine`.
- Produces `createEngine(kind: 'pixi' | 'three', host: HTMLElement, opts: EngineOptions): Promise<LakeEngine>` in `createEngine.ts`; the `'three'` branch uses `await import('../engine3d/engine3d')`.
- Produces `params.engine: 'pixi' | 'three'` from `?engine=3d` (default `'pixi'`).

- [ ] **Step 1: Write the failing test** in `params.test.ts`: `?engine=3d` gives `'three'`; missing, `?engine=pixi` and `?engine=x` give `'pixi'`.
- [ ] **Step 2: Run** `npm test -- params` in `frontend/`. Expected: FAIL (`engine` undefined).
- [ ] **Step 3: Implement** the parameter in `perf/params.ts` and extract `LakeEngine`, `EngineEvents`, `EngineOptions` into `engine/api.ts`; make `Engine implements LakeEngine`; change `useEngine` to take a `kind` option and call `createEngine`; type `engine` state as `LakeEngine`. Fix every compile error by widening usages to `LakeEngine`, not by casting.
- [ ] **Step 4: Install** `three` and `@types/three` at the version family the skills target (r186); record the exact versions in the commit message. Create a stub `engine3d/engine3d.ts` exporting `class Engine3D implements LakeEngine` only if needed for the dynamic import to type-check; every method throws `new Error('not implemented')`.
- [ ] **Step 5: Run** `npm test && npm run typecheck && npm run build`. Expected: all pass; build output shows `three` in its own lazy chunk, absent from the main chunk (record both sizes).
- [ ] **Step 6: Document** `?engine=3d` in the README query table. Commit.

---

### Task 2: Orbit camera maths

**Files:**
- Create: `frontend/src/engine3d/tokens3d.ts`, `frontend/src/engine3d/orbitCamera.ts`
- Test: `frontend/src/engine3d/orbitCamera.test.ts`

**Interfaces:**
- Produces in `tokens3d.ts`: `SCALE = 0.1`, `ELEVATION_MIN_DEG = 8`, `ELEVATION_MAX_DEG = 80`, `DISTANCE = { min: 12, max: 140 }` (starting values; tuned in Task 7), `LAKE_BOUNDS` in scene units derived from `WORLD`, `ORBIT_MAX_RATE_RAD_PER_S`.
- Produces `class OrbitCamera` with: `azimuth`, `elevation` (radians), `distance`, `target: {x,z}`; `rotateBy(dAzimuth, dElevation)`, `zoomBy(factor)`, `panBy(dxScreen, dyScreen, viewportHeightPx)`, `flingRotate(vAzimuth, vElevation)`, `glideTo(target: {x,z}, distance: number, durationMs: number)`, `update(dtMs: number)`, `position(): {x,y,z}`.
- Rules: elevation clamped to limits; distance clamped to `DISTANCE`; target clamped inside `LAKE_BOUNDS`; rotation speed capped at `ORBIT_MAX_RATE_RAD_PER_S`; inertia decays with a 450 ms constant (same as M1); `glideTo` ends exactly on its target; reduced motion is handled by the caller passing `durationMs = 0`.

- [ ] **Step 1: Write failing tests**: elevation clamps at both limits for large inputs (including `Infinity` and `NaN` ignored); distance clamps; target clamps to bounds; `position()` is never below y=0 and finite at both elevation limits; panning shifts the target in the camera's right/forward directions for azimuth 0 and 90°; rotation rate cap applies to `flingRotate`; inertia velocity falls below 1% after 2 s of `update`; `glideTo` with duration 0 jumps, with 600 ms lands exactly after 600 ms of updates.
- [ ] **Step 2: Run** `npm test -- orbitCamera`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `OrbitCamera` in `orbitCamera.ts` to satisfy the tests.
- [ ] **Step 4: Run** `npm test -- orbitCamera`. Expected: PASS. Commit.

---

### Task 3: Candle instance packing and picking

**Files:**
- Create: `frontend/src/engine3d/instances.ts`, `frontend/src/engine3d/picking.ts`
- Test: `frontend/src/engine3d/instances.test.ts`, `frontend/src/engine3d/picking.test.ts`

**Interfaces:**
- Consumes `CandleSummary` (`types/candle.ts`), `EMOTION_COLORS`, `heightFraction` and `dropExpired` from `engine/lifetime.ts`.
- Produces `class CandleInstances`: `constructor(capacity: number)`, `add(c: CandleSummary, nowMs: number): boolean` (false if already expired or id exists), `remove(id: string): boolean` (swap with last), `update(c: CandleSummary): void`, `indexOf(id): number`, `get count(): number`, `get(id): CandleSummary | null`, typed arrays `position` (xyz, scene units), `phase`, `heightFrac`, `colour` (rgb), `birth` (ms offset), `flags`, plus `dirty: boolean`. Capacity doubles when full; arrays are replaced and `dirty` stays true.
- Produces `class CandleGrid` in `picking.ts`: `rebuild(positions, count)`, `nearest(x: number, z: number, maxDist: number): number` (index or -1), cell size 4 scene units. And `pickRadiusScene(distance: number, viewportHeightPx: number, fovDeg: number, minPx = 22): number` returning the scene-space radius equal to `minPx` on screen at that distance.

- [ ] **Step 1: Write failing tests**: add/remove keeps `count` right; removing a middle element moves the last element into its slot and `indexOf` stays correct for all remaining ids; removing the last element works; duplicate id add returns false; expired candle add returns false; growth from capacity 2 to 1,000 keeps all data; `nearest` returns the closest of several candidates, -1 beyond `maxDist`, and agrees with brute force on 1,000 seeded random points for 200 random queries; `pickRadiusScene` grows linearly with distance and equals 22 px worth at a known case computed by hand in the test.
- [ ] **Step 2: Run** `npm test -- instances picking`. Expected: FAIL.
- [ ] **Step 3: Implement** both modules.
- [ ] **Step 4: Run** `npm test`. Expected: all pass. Commit.

---

### Task 4: Renderer, sky, terrain and water

**Files:**
- Create: `frontend/src/engine3d/scene.ts`, `frontend/src/engine3d/water.ts`, `frontend/src/engine3d/sky.ts`, `frontend/src/engine3d/terrain.ts`, `frontend/src/engine3d/shaders/water.vert.ts`, `frontend/src/engine3d/shaders/water.frag.ts`, `frontend/src/engine3d/shaders/sky.ts`
- Read first: `threejs-fundamentals`, `threejs-shaders`, `threejs-textures`, `threejs-materials`, `threejs-lighting`.

**Interfaces:**
- Produces `createSceneParts(): { scene: THREE.Scene; water: Water; sky: Sky; terrain: Terrain }`, each part with `update(timeSec: number, calm: boolean)` and `dispose()`.
- Water: one plane covering the lake; `ShaderMaterial` with two scrolling procedural normal layers (generated in the shader, no image assets), fresnel, sky-colour reflection, and a shore mask from a distance-field `DataTexture` baked from the M1 shoreline polygon (reuse the shape in `layers/shore.ts`). Uniforms `uTime`, `uCalm`, `uShoreMask`. Deep centre dark, shallow edge lighter (R-WA-2).
- Sky: inside-out sphere, gradient from `PALETTE.zenith` to `duskViolet` at the horizon, procedural stars.
- Terrain: low ring of land with a lake-shaped hole, a few hills; flat shading by vertex colour. No trees or reeds in Stage 1.
- Fog: `THREE.FogExp2` with `PALETTE` colour. Lighting: one directional moon plus ambient.

- [ ] **Step 1: Implement** the parts. Colours come from `PALETTE` converted once.
- [ ] **Step 2: Verify visually.** Build a throwaway page route is not allowed; verify through Task 7's engine instead. Here only run `npm run typecheck` and `npm run lint`. Expected: clean.
- [ ] **Step 3: Commit.**

---

### Task 5: Instanced candles

**Files:**
- Create: `frontend/src/engine3d/candleMesh.ts`, `frontend/src/engine3d/shaders/candle.vert.ts`, `frontend/src/engine3d/shaders/candle.frag.ts`
- Read first: `threejs-geometry`, `threejs-shaders`, `threejs-performance`.

**Interfaces:**
- Consumes `CandleInstances` (Task 3).
- Produces `class CandleMesh`: `constructor(instances: CandleInstances)`, `readonly object: THREE.Object3D`, `sync(nowMs: number, timeSec: number, wind: number, calm: boolean): void`, `setSelected(index: number): void`, `dispose()`.
- One `InstancedMesh` for body, one for flame billboards, one additive glow, one mirrored glow streak under the surface. Instance attributes come from the typed arrays in `CandleInstances` (`InstancedBufferAttribute`, `needsUpdate` only when `dirty`). Bob, drift and flicker are computed in the vertex shader from `phase` and time. Body height uses `heightFrac`. Colour from `colour`. No per-candle JS work in `sync` beyond uploading dirty attributes and setting uniforms.
- Far LOD: beyond `LOD_FAR_DISTANCE` the shader collapses the body and draws only the glow.

- [ ] **Step 1: Implement** the shaders and `CandleMesh`.
- [ ] **Step 2: Run** `npm run typecheck && npm run lint`. Expected: clean. Commit.

---

### Task 6: Input and `Engine3D`

**Files:**
- Create: `frontend/src/engine3d/input3d.ts`
- Modify: `frontend/src/engine3d/engine3d.ts` (replace the Task 1 stub)
- Read first: `threejs-interaction`, `threejs-fundamentals`.

**Interfaces:**
- Consumes `OrbitCamera`, `CandleInstances`, `CandleGrid`, `CandleMesh`, `createSceneParts`, `ServerClock`, `FrameStats`, `TierGovernor`, `EngineEvents`, `dropExpired`, `resolveSelection` (reuse its rules), `TIERS`.
- Produces `Engine3D.create(host, opts): Promise<Engine3D>` and all `LakeEngine` members with the same semantics as `Engine`. Specifics:
  - Pointer input on the host: left drag rotates, right drag or Shift+drag pans, wheel zooms, one-finger touch rotates, two-finger pinch zooms and pans, arrows rotate, Shift+arrows pan, `+`/`-` zoom, Escape deselects. A click (movement under 6 px) selects the nearest candle within `pickRadiusScene` using the ground-plane intersection of the pointer ray. Pointer capture is released on `pointercancel` and `lostpointercapture`.
  - `selectCandle(id, {glide})` glides the camera (instant when reduced motion).
  - One update loop, dt clamped to 100 ms, stats recorded exactly as in `Engine`, expiry runs in the same frame via `dropExpired` and fires `onExpire`.
  - Tiers: `TIERS[tier].resolutionCap` caps `renderer.setPixelRatio`; low tier skips the mirrored glow and uses fewer water octaves. The governor steps down as in M1.
  - `webglcontextlost` calls `preventDefault`, stops the loop and raises `onContextLost`; `webglcontextrestored` rebuilds materials and attributes and raises `onContextRestored`.
  - `create` throws if WebGL2 is unavailable (the hook shows the existing `webgl` error). `destroy()` is idempotent and safe before `create` resolves.
  - The host keeps `role="application"` and keyboard handling like M1.

- [ ] **Step 1: Write failing tests** for the parts that are pure and live in `input3d.ts`: a `classifyPointerGesture` helper (`'tap' | 'rotate' | 'pan' | 'pinch'`) given button, shift key, pointer count and travel distance. Cases: left drag over 6 px is rotate; under 6 px on release is tap; right button is pan; shift+left is pan; two touch pointers are pinch; a touch that gains a second pointer becomes pinch.
- [ ] **Step 2: Run** `npm test -- input3d`. Expected: FAIL. Then implement the helper and re-run. Expected: PASS.
- [ ] **Step 3: Implement** `input3d.ts` wiring and `Engine3D`.
- [ ] **Step 4: Run** `npm test && npm run typecheck && npm run lint && npm run build`. Expected: all pass. Commit.

---

### Task 7: Browser verification and tuning

**Files:**
- Modify as needed: files from Tasks 2 to 6 (constants only unless a defect is found).
- Scratch scripts in the scratchpad directory, not in the repo (as in M1).

- [ ] **Step 1: Run the dev server** and open `?engine=3d&count=1000` in headless Chrome with `--headless=new --use-angle=swiftshader --enable-unsafe-swiftshader`. Take screenshots at default view, at both elevation limits, and zoomed to a candle. Expected: lake, shore and sky visible; candles on the water; no black canvas; no console errors. Look at every screenshot before continuing.
- [ ] **Step 2: Scripted input checks** over CDP: left drag changes azimuth; vertical drag stops at the limits; wheel changes distance and stops at limits; click on a candle selects it and glides; Escape deselects; arrow keys rotate; right-drag pans and stays inside the bounds. Write any failure down and fix it test-first when the cause is pure logic.
- [ ] **Step 3: Moments**: `addCandle` (own and other), 10 rapid supports, expiry, delete, 200-candle burst. In Stage 1 these only need to be correct (candle appears, changes, disappears); the polished animations are Stage 2. Record any gap as a Stage 2 item.
- [ ] **Step 4: Context loss**: use `WEBGL_lose_context` to lose and restore; the scene returns and `onContextRestored` fires.
- [ ] **Step 5: StrictMode**: mount, unmount and remount quickly; confirm exactly one canvas and no console error.
- [ ] **Step 6: Tune** `DISTANCE`, fog density and water brightness by eye from the screenshots; record the final values in `tokens3d.ts`. Commit.

---

### Task 8: Measurement and gate

**Files:**
- Create: `docs/PERF-3D-S1.md`
- Modify: `docs/ROADMAP.md`, `docs/VISUAL-3D.md` (status line)

- [ ] **Step 1: Desktop matrix** on a production build with `?engine=3d&perf=1&tier=<t>&auto=0`, tiers low, medium, high, at 100, 500, 1,000 candles, camera at default and at the lowest elevation. Record fps, frame interval p50/p95, and JS update p50/p95 as M1 did. Say what was not measured (GPU time, draw calls unless read from `renderer.info`, memory). Include `renderer.info.render.calls` and `triangles` for 1,000 candles, read from the dev build.
- [ ] **Step 2: Compare** with the M1 numbers in `docs/PERF-M1.md` at the same candle counts. State the difference without interpretation beyond what the numbers show.
- [ ] **Step 3: Phone procedure.** Write the exact steps for the owner into `PERF-3D-S1.md`: serve the production build on the LAN (`npm run build && npx vite preview --host`), open it on the phone, use `?engine=3d&perf=1&count=1000&tier=low&auto=0`, read the overlay after 30 seconds, repeat with `?engine=pixi` for the M1 baseline, and report phone model, browser, fps and p95. The owner runs this; mark the results section "pending owner".
- [ ] **Step 4: Gate rule** written in the document: low tier at least 30 fps at 1,000 candles passes; below that, Stage 2 starts with a cut list (mirrored glow, water octaves, star count, pixel-ratio cap) applied in that order and re-measured. The design is not reverted.
- [ ] **Step 5: Update** `ROADMAP.md` (Stage 1 built, gate pending the phone) and the `VISUAL-3D.md` status line. Run `npm test && npm run typecheck && npm run build`. Expected: all pass. Commit.

---

## Closing checks

- The default path (`?engine` absent) still uses PixiJS and behaves as in M1: rerun the M1 scripted input check; expected 10/10.
- Main-chunk size did not grow by more than the dynamic-import stub; `three` is in a lazy chunk.
- Ledger lists every ruling; deferred minors go in the final message.
