# Milestone 1: measured rendering performance

Read the limits first. These numbers say the scene is **not a problem on a recent desktop**. They say nothing about phones, which is where the risk is.

## What was measured, and how

- **Machine:** Apple M5, 10 cores, 24 GB, macOS 26.7.3. **Browser:** Google Chrome 159.0.8154.59 in `--headless=new` mode (real time, no virtual-time budget), window 1920 by 1080. The GPU path of headless Chrome was not inspected; do not assume it matches a normal window.
- **Build:** production build served by `vite preview`; quality tier forced to `high` (`?tier=high&auto=0`).
- **Method:** each condition ran for 38 seconds. The overlay's `[perf]` console lines (every 500 ms, over a rolling window of the last 240 frames) were logged, and the figures below are the mean of the last 20 lines (the last 10 seconds). Camera at the center of the lake (`?cam=2000,1200,<zoom>`).
- **Metrics:** `frame` is the interval between animation frames, which is **capped by the display's 60 Hz refresh**, so it cannot show headroom. `JS update` is the time spent in our own per-frame update function (candle animation, culling); it **excludes** PixiJS's render pass and the GPU work, so it is also not the full cost.
- **Not measured:** draw calls (no documented PixiJS API to read them; inspect with browser GPU tooling), GPU time, memory, battery, anything on a phone or tablet, Safari or Firefox, a low-end laptop.

## Results

Zoom 0.5 is the whole lake in view (shoreline visible), the heaviest case for visible candles. Sim = the mock "other people" simulator.

| Candles | Sim | Zoom | Device pixel ratio | fps | Frame p50 / p95 (ms) | JS update p50 / p95 (ms) |
|---|---|---|---|---|---|---|
| 50 | off | 0.5 | 1 | 60.0 | 16.7 / 16.7 | 0.22 / 0.34 |
| 50 | on | 0.5 | 1 | 60.0 | 16.7 / 16.7 | 0.30 / 0.44 |
| 100 | off | 0.5 | 1 | 60.0 | 16.7 / 16.8 | 0.40 / 0.51 |
| 100 | on | 0.5 | 1 | 60.0 | 16.7 / 16.7 | 0.50 / 0.64 |
| 500 | off | 0.5 | 1 | 60.0 | 16.7 / 16.7 | 1.79 / 2.00 |
| 500 | on | 0.5 | 1 | 60.0 | 16.7 / 16.7 | 1.70 / 1.95 |
| 1,000 | off | 0.5 | 1 | 60.0 | 16.7 / 16.7 | 3.13 / 3.51 |
| 1,000 | on | 0.5 | 1 | 60.0 | 16.7 / 16.8 | 3.39 / 3.91 |
| 1,000 | off | 1.5 | 1 | 60.0 | 16.7 / 16.8 | 1.00 / 1.24 |
| 100 | off | 0.5 | 2 | 60.0 | 16.7 / 16.8 | 0.50 / 0.60 |
| 1,000 | off | 0.5 | 2 | 60.0 | 16.7 / 16.7 | 3.42 / 3.80 |

(With the simulator on, the count drifts a little above the starting number as mock people add candles.)

**Correction.** A first run of this matrix used `?cam=` on the production build, where the parameter was ignored, so it ran at the default zoom instead of 0.5 and reported about half these JS costs (1.3 ms at 1,000). That was found by checking a screenshot, the parameter was made to work in production builds, and the whole matrix was rerun. The table above is the rerun.

## What this does and does not tell us

- On this machine the display's 60 fps refresh rate was met at every tested count, at device pixel ratio 1 and 2. Because the frame interval is capped by the display, this shows the scene is not falling behind, not how much headroom there is. Our JavaScript update costs about 3.1 ms of a 16.7 ms frame at 1,000 candles with the whole lake in view (about 1.0 ms when zoomed in to 1.5, because most candles are then culled).
- JS update cost grows roughly linearly with the number of visible candles (0.4 ms at 100, 1.8 ms at 500, 3.1 ms at 1,000). That is the part a phone's slower CPU will multiply.
- **No claim is made for phones.** A phone CPU is several times slower and its GPU is far weaker for large additive glows. The 1,000-candle whole-lake view is visually very dense (the glows merge into a bright wash), and it is also the heaviest fill-rate case. This needs a real phone: run `npm run dev -- --host` (or serve the build) and open `?perf=1&count=1000&tier=high&auto=0&cam=2000,1200,0.5`, then the lower tiers, and record the overlay.
- An earlier run on the development server (unminified) is not comparable; always measure the production build.
- Frames were slowed artificially (a busy loop on the main thread) to test the quality governor; it stepped `high` to `medium` after about 3 s and to `low` after about 10 s and stayed there. That proves the logic, not how a real phone behaves. CPU throttling emulation did not take effect in this headless setup, so it was not used.

## Colour-vision check of the seven emotions

Seven candles side by side at zoom 1.1, captured with Chrome's vision-deficiency emulation.

- **Normal vision:** the tints are soft. They are distinguishable but gentle; the flame itself is always warm white.
- **Deuteranopia / protanopia (red-green):** Peace, Love and Healing collapse into grey-white; Hope and Gratitude into the same yellow; Comfort and Remembrance into the same blue.
- **Achromatopsia (no colour):** all seven look the same.
- **Conclusion:** colour alone cannot carry the emotion in the scene. The detail panel, the form and the candle list always give the emotion name in text, so no information is lost, but the lake itself is not distinguishable. A second in-scene cue (a flame or halo shape, or a small glyph) is recommended if emotion should be readable at a glance. Not implemented.

## How to repeat

```bash
cd frontend && npm run build && npx vite preview --port 5198
# open in Chrome (any real window or a phone on the same network, using --host):
#   http://localhost:5198/?perf=1&count=1000&tier=high&auto=0&sim=0&cam=2000,1200,0.5
```
Let it run for 30 seconds, then read the overlay or the `[perf]` lines in the console.
