# Afterglow 3D: requirements

Status: **agreed by the owner on 2026-12-17** (all recommendations accepted). Stage 1 (minimal 3D behind `?engine=3d`) is built; the phone gate is pending (see `docs/PERF-3D-S1.md`). Stages 2 and 3 are not started.
All numbers marked *target* are goals, not measurements. Nothing in this document claims a measured result.

## 1. Why

The owner wants camera rotation and more realistic water. The M1 engine is a 2D PixiJS scene, so both are out of reach there. Heavier rendering is accepted if it is measured and gated (R-P-4).

References studied (string analysis of minified bundles only; neither site was rendered or measured): lightapaw.com and sansatemple.com. Both use vanilla Three.js with glTF, instancing and custom shaders.

## 2. Principles

- **R-0.1** The public `Engine` API and `EngineEvents` do not change. React UI, i18n, mock data and simulator, the accessible candle list, the tier governor, the perf overlay and the query parameters keep working. Losing a feature is a failure.
- **R-0.2** One new dependency: `three`. No React Three Fiber, physics or post-processing libraries. `pixi.js` is removed once parity is reached.
- **R-0.3** `frontend/src/engine/` still never imports React, and React never updates per frame.

## 3. Camera

- **R-CAM-1** Orbit camera around the lake. Azimuth is free.
- **R-CAM-2** Elevation is limited to about 8° to 80° (decision 2). The camera never goes under the water or flips.
- **R-CAM-3** Distance has a minimum and a maximum. The look-at point stays inside the lake bounds.
- **R-CAM-4** Mouse: left drag rotates, right drag or Shift+drag pans, wheel zooms. Touch: one finger rotates, two fingers pinch-zoom and pan (decision 1). Keyboard: arrows rotate, Shift+arrows pan, `+` / `-` zoom. All have inertia.
- **R-CAM-5** Selecting a candle glides the camera to it. In calm mode the move is instant.
- **R-CAM-6** No automatic rotation or camera shake. Rotation speed is capped.

## 4. World

- **R-W-1** Procedural terrain: low shore, hills, instanced trees and reeds (decision 5). Authored models only if the owner supplies them later (glTF + Draco + KTX2).
- **R-W-2** Procedural night sky dome with stars and a violet horizon. Night only.
- **R-W-3** Height fog plus light fog near the shore, so the shore does not read as a wall.
- **R-W-4** One moon directional light plus ambient. **No real light per candle.** At most about 8 pooled real lights for the nearest candles. Glow uses additive sprites and emissive.

## 5. Water

- **R-WA-1** Dedicated shader: two scrolling normal layers, fresnel, sky reflection.
- **R-WA-2** Shoreline mask from a distance-field texture: shallow and light near the edge, deep and dark in the middle.
- **R-WA-3** Candle reflections: an inverted glow streak under each candle that ripples with the water.
- **R-WA-4** Real-time planar reflection is **deferred** (decision 3). It is considered for the high tier only after a phone measurement.
- **R-WA-5** With reduced motion or calm mode the water is still or very slow.

## 6. Candles

- **R-C-1** Base and body are `InstancedMesh`; the flame is a billboard or shader; the glow is an additive sprite. The soft look of M1 is kept (decision 7), not a realistic wax model.
- **R-C-2** Bob, drift and flicker run in the vertex and fragment shader, so there is no per-candle CPU work.
- **R-C-3** Remaining life to height, emotion colour, selection, ignite, support, expire and delete are instance attributes. Timings match M1.
- **R-C-4** Far candles collapse to a point (LOD).
- **R-C-5** Picking: a lake-plane and spatial grid find the nearest candidates, then a ray test. No full-scene raycast. Touch targets are at least 22 px on screen.
- **R-C-6** A second emotion cue besides colour (decision 8): a shape variation of the flame or base per emotion. This closes the colour-vision gap recorded in `PERF-M1.md`. The names stay in text.

## 7. Performance and quality (targets)

- **R-P-1** 1,000 candles. Desktop 60 fps. Mid-range phone, low tier, at least 30 fps (decision 6). The reference phone is still to be named by the owner.
- **R-P-2** Tiers stay: pixel-ratio cap, water complexity, particle count, star and tree count, bloom (high tier only, off by default). The governor only steps down.
- **R-P-3** The 3D chunk loads lazily. The UI and a loading state appear first, and the lake fades in.
- **R-P-4** **Gate.** Before the full build, a minimal version (orbit camera, water shader, 1,000 instanced candles) is measured on the reference phone. If the low tier misses the target, features are cut. The design is not reverted.
- **R-P-5** WebGL2 is required. Unsupported or lost context shows the existing messages. There is no 2D fallback (decision 4); the low tier is the fallback.
- **R-P-6** Rendering stops in a hidden tab. Large frame gaps are clamped, as in M1.

## 8. Accessibility

- **R-A-1** The DOM candle list, keyboard-only use, focus management and live regions are unchanged.
- **R-A-2** Calm mode and OS reduced motion: instant camera moves, still water and fog, no fireflies.
- **R-A-3** Orbit input must have keyboard equivalents (R-CAM-4) and must not trap focus.

## 9. Testing

- **R-T-1** Unit tests for pure logic: orbit camera limits and easing, picking, instance data packing, distance-field generation.
- **R-T-2** The M1 real-browser checks (input, moments, UI flow, form, accessibility, tier governor, review regressions) all pass on the 3D engine before parity is declared.
- **R-T-3** Performance is measured on a production build and the phone numbers are recorded. Unmeasured values are not claimed.

## 10. Decisions

| # | Decision | Chosen |
|---|---|---|
| 1 | Touch mapping | One finger rotates; two fingers pinch-zoom and pan |
| 2 | Elevation | About 8° to 80° |
| 3 | Planar reflection | Deferred; high tier only after phone measurement |
| 4 | 2D engine | Removed after parity; no 2D fallback |
| 5 | Terrain and trees | Procedural |
| 6 | Reference phone and floor | Low tier at least 30 fps; **phone model still open** |
| 7 | Candle style | Keep the soft M1 style |
| 8 | Second emotion cue | Include (R-C-6) |

Items 7 and 8 had no explicit recommendation in the proposal. The values above are my defaults, taken because the owner said to proceed as recommended. Change them if they are wrong.

## 11. Stages

1. **Minimal 3D.** Add `three`. Orbit camera, water shader, 1,000 instanced candles behind the `Engine` API. Phone measurement is the gate (R-P-4).
2. **Parity.** Ignite, support, expire, delete, selection, input, tiers, perf overlay, accessibility. All M1 checks pass. Remove `pixi.js`.
3. **Polish.** Shore, sky, fog, second emotion cue, optional reflection. Update `VISUAL.md`, `DECISIONS.md` (D11) and `ROADMAP.md`.

## 12. Open items

- Reference phone model (decision 6).
- Whether M1 stays on its own branch and is merged before 3D work starts (asked earlier, unanswered).
- M2 backend prerequisites in `ROADMAP.md` are unchanged and still open.
