# 3D Stage 1: measured performance and the phone gate

Read the limits first. These numbers show the Three.js engine is **not falling behind on a recent desktop**. They say nothing about phones, which is the gate (R-P-4 in `VISUAL-3D.md`). **The phone result is pending the owner.**

## What was measured, and how

- **Machine:** Apple M5 Mac, Google Chrome in `--headless=new` mode (real time), window 1280 by 800, device pixel ratio 1. The GPU path of headless Chrome was not inspected; do not assume it matches a normal window.
- **Build:** production build served by `vite preview`, `?engine=3d&perf=1&auto=0&sim=0&tier=<t>&count=<n>`, three 0.186.0.
- **Method:** each condition ran 30 seconds; figures are the mean of the last 20 overlay lines (`[perf]`, every 500 ms, rolling window of 240 frames). "Default view" is the starting camera (35° elevation, distance 90). "Low view" is the camera pushed to the lowest elevation with the arrow key (8°, horizon and sky visible).
- **Draw calls and triangles** were read from `renderer.info` on the development server (a different build), once, 3 seconds after load.
- **Not measured:** GPU time, memory, battery, any phone or tablet, Safari or Firefox, a low-end laptop.

## Results (desktop)

| Tier | Candles | View | fps | Frame p50 / p95 (ms) | JS update p50 / p95 (ms) |
|---|---|---|---|---|---|
| low | 100 | default | 30.0 | 33.3 / 33.4 | 0.00 / 0.10 |
| low | 500 | default | 30.0 | 33.3 / 33.4 | 0.06 / 0.16 |
| low | 1,000 | default | 30.0 | 33.3 / 33.4 | 0.10 / 0.20 |
| low | 1,000 | low | 30.0 | 33.3 / 33.4 | 0.10 / 0.20 |
| medium | 1,000 | default | 60.0 | 16.7 / 16.8 | 0.00 / 0.10 |
| medium | 1,000 | low | 60.0 | 16.7 / 16.7 | 0.10 / 0.15 |
| high | 1,000 | default | 60.0 | 16.7 / 16.8 | 0.10 / 0.20 |
| high | 1,000 | low | 60.0 | 16.7 / 16.8 | 0.09 / 0.18 |

All 18 conditions (100, 500 and 1,000 candles, both views) reached the display's refresh rate for their tier; the full matrix is in the scratch output and every row looked like these. The low tier is **capped at 30 fps by design** (`TIERS.low.fpsCap`), so its 30.0 shows the cap was held, not how much capacity is left.

`renderer.info` at 1,000 candles: **high 15 draw calls, 50,006 triangles; low 14 draw calls, 48,006 triangles** (8 and 7 shader programs).

## Comparison with the PixiJS engine (same machine, same day)

PixiJS, `tier=high`, `?cam=2000,1200,0.5` (whole lake), production build:

| Candles | PixiJS JS update p50 / p95 (ms) | Three.js (high, default view) |
|---|---|---|
| 100 | 0.39 / 0.53 | 0.00 / 0.10 |
| 500 | 0.90 / 1.23 | 0.00 / 0.10 |
| 1,000 | 2.35 / 2.81 | 0.10 / 0.20 |

Both held 60 fps. The JS time per frame is much lower in Three.js because bob, drift and flicker run in the shaders. **JS update time excludes the render call and the GPU**, so this is not a total frame cost, and the two engines' "update" functions do different work. Do not read it as "Three.js is N times faster".

## What this does and does not tell us

- On this machine the 3D scene is not falling behind at 1,000 candles in any tier. The frame interval is capped by the display, so headroom is unknown.
- Per-candle CPU work is close to zero and draw calls are about 15 regardless of candle count. What can still hurt on a phone is **fill rate** (additive glows and water streaks overlap heavily at 1,000 candles) and the **water fragment shader** (full screen). Neither was measured on a phone.
- A phone GPU is far weaker than this machine's. No claim is made for phones.

## Phone procedure (for the owner)

1. On the computer: `cd frontend && npm run build && npx vite preview --host --port 5198`. Note the Network address it prints.
2. Put the phone on the same Wi-Fi and open `http://<address>:5198/?engine=3d&perf=1&count=1000&tier=low&auto=0&sim=0`.
3. Leave it for 30 seconds without touching it, then write down the overlay: fps, frame p50 / p95, tier.
4. Drag to tilt the camera to the lowest angle (horizon visible) and repeat step 3.
5. Repeat steps 2 to 4 with `tier=medium`.
6. Baseline: open `http://<address>:5198/?perf=1&count=1000&tier=low&auto=0&sim=0&cam=2000,1200,0.5` (the PixiJS engine) and read the same numbers.
7. Report: phone model, browser and version, and the numbers.

## Gate rule

- **Pass:** low tier at least 30 fps (the cap) with frame p95 at or below 40 ms at 1,000 candles, in both views.
- **Fail:** Stage 2 starts with a cut list, applied in this order and re-measured after each step: (1) drop the water streaks (already off in low), (2) drop the ripple layer (already off in low), (3) reduce the glow quad size, (4) reduce star density and the sky dome resolution, (5) lower the pixel-ratio cap for the low tier. The design is not reverted.

## Results from the phone

Pending the owner.
