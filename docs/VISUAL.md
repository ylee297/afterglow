# Afterglow — Visual Direction

Status: Milestone 1 (visual prototype) is implemented. Every number in this document is a **starting value tuned by screenshot, not yet by the owner's eye**, and performance figures are targets. Measurements are in `docs/PERF-M1.md`. What changed while building is in §15 (as built).

## 1. Decisions this document relies on

| Decision | Value |
|---|---|
| Languages | Multi-language. English is the default and the fallback. |
| Message length | 280 characters (counted as user-perceived characters / grapheme clusters, not UTF-16 units) |
| World | A **bounded lake**. The camera cannot leave it. |
| Emotions | Peace (white), Hope (yellow), Love (red), Comfort (blue), Remembrance (purple), Healing (green), Gratitude (orange) |
| Candle lifetime | 24 h initial, +1 h per unique support, 7 d maximum (configurable server-side) |

## 2. Principles

1. **The light is the subject.** The one memorable thing is candlelight on dark water: warm glow, a reflection streak, a slow flicker. Everything else (sky, shore, fog, UI) stays quiet so the candles carry the scene.
2. **Slow, and never demanding.** Nothing flashes, bounces or asks for attention. Motion that answers a person's action may be noticeable; ambient motion should go unnoticed unless you look for it.
3. **Presence over information.** The scene shows that others exist (lights, ripples, new candles) without numbers, rankings or badges.
4. **Words belong to the DOM.** Stories are real text (selectable, translatable, readable by screen readers), never drawn into the canvas.
5. **Color is never the only signal.** Every emotion also has a name in text.

What we avoid, deliberately: a card/dashboard UI, one-radius-everywhere component kits, grey drop shadows, gradient washes as decoration, neon, tracked all-caps labels, and the stock "dark background plus one acid accent" look. The palette below is a night scene with seven emotion colors, not a brand accent.

## 3. The world

### 3.1 Shape and coordinates

- A bounded lake in **world units** (1 unit = 1 CSS px at zoom 1). Starting size: 4000 × 2400. Origin at the top-left of the lake.
- The lake is ringed by a **shore silhouette** (low hills, reeds, a few tree shapes) on all four sides. The shore is both the boundary and the depth cue: fog thickens toward it, so the edge never looks like a wall.
- Candle positions come from the server and are stored in world units. The client only maps them to screen space.
- Density is a tuning knob. Starting assumption: the lake should feel populated at around 300 candles and still readable at 1,000. The mock data in M1 is how we find out.

### 3.2 Depth in 2D (no 3D engine)

World `y` runs from far (top, near the horizon) to near (bottom). Depth is faked with a single scale function:

```
depth(y)  = y / worldHeight                      // 0 far .. 1 near
scale(y)  = lerp(0.35, 1.0, depth(y))            // far candles are smaller
haze(y)   = lerp(0.65, 0.0, depth(y))            // far candles are hazier (lower alpha, bluer)
```

Parallax: sky and stars move at ~10–20% of camera speed, the shore at ~40%, water and candles at 100%, foreground fog at ~120%.

### 3.3 Camera

- Pan with drag (pointer events, one code path for mouse and touch); zoom with wheel and pinch, plus visible `+` / `−` buttons.
- Zoom range, starting assumption: **0.5 (whole lake visible) to 3.0 (one candle fills a third of the screen)**. Camera position is clamped so the visible rect stays inside the lake plus a small margin.
- Panning has gentle inertia (about 600 ms decay). Zoom is eased, never stepped.
- Focusing a candle (selection, keyboard, "find my candle") glides the camera to it over 700–900 ms with an ease-in-out curve.
- Camera state lives in the engine, not in React state.

### 3.4 Level of detail

Detail follows the on-screen size of a candle, not the zoom number.

| Tier | When | What is drawn |
|---|---|---|
| Far | candle under ~12 px tall | one tinted glow sprite, a slow alpha twinkle, no flame animation |
| Mid | ~12–40 px | glow, candle body, flame (shared flicker frames), reflection streak |
| Near | over ~40 px | everything above plus per-candle flicker, a soft heat shimmer, rising motes, wax detail |

Off-screen candles are culled. Candles far below the horizon line cost almost nothing.

## 4. Layer stack (back to front)

Layers are separated by blend mode on purpose: in PixiJS v8, switching blend mode between consecutive children breaks a batch, so all additive sprites live in their own layers rather than being mixed into each candle's container.

| # | Layer | Blend | Technique |
|---|---|---|---|
| 0 | Sky | normal | One baked vertical gradient texture |
| 1 | Stars | normal / add | A static starfield texture, plus ~20 individually twinkling sprites (slow alpha sine, random phase) |
| 2 | Far shore and far fog | normal | Baked silhouette sprites with a haze tint |
| 3 | Water base | normal | Baked deep-navy gradient, slightly lighter toward the horizon |
| 4 | Water motion | add (very low alpha) | Two tiling ripple textures drifting in different directions; no full-screen filter in the first pass |
| 5 | Reflections | add | One stretched, wobbling glow streak per candle under its base |
| 6 | Candle bodies | normal | Float, wax body, wick. Sorted by `y`; re-sort only when positions change coarsely |
| 7 | Glow and flame | add | Tinted glow sprites and flame sprites from shared textures |
| 8 | Particles | add | Fireflies, motes, smoke wisps (ParticleContainer) |
| 9 | Foreground fog | normal | A few large, very low alpha sprites drifting slowly; edge vignette |
| — | DOM overlay | — | React UI (see §8) |

The world (layers 3–8) lives in one render group so panning moves a single matrix. Whether a full-screen water shader is worth its cost is a **measure-first** question; it is only tried after the sprite-based water is judged by eye.

## 5. Palette

Names describe role, not brand. Hex values are starting points; all text and UI colors must be contrast-checked in M1.

### 5.1 Scene

| Name | Hex | Use |
|---|---|---|
| Zenith | `#060A1C` | Top of the sky, deepest water |
| Midnight | `#0E1636` | Sky mid-tone, water |
| Dusk violet | `#2A2150` | A faint violet band near the horizon (used sparingly) |
| Shore | `#04060F` | Shore silhouettes (almost, but not exactly, black) |
| Mist | `#3A4A7A` | Fog tint, always at low alpha |
| Starlight | `#CFD8FF` | Stars, UI text, moonlit highlights |
| Candlelight | `#FFC468` | The default warm light; shared ambient glow |

### 5.2 Emotions

The flame core is always a warm white; the **glow, reflection and ring** carry the emotion color. Emotion colors are applied with sprite `tint` on shared white textures, so every candle keeps using the same texture source.

| Emotion | Color | Hex |
|---|---|---|
| Peace | white | `#E9ECF5` |
| Hope | yellow | `#FFD35C` |
| Love | red | `#F2546E` |
| Comfort | blue | `#6FA8FF` |
| Remembrance | purple | `#A98BFF` |
| Healing | green | `#5FD6A0` |
| Gratitude | orange | `#FF9A4A` |

Known risks to test in M1: Hope vs. Gratitude (yellow vs. orange) and Healing vs. Peace at low glow alpha can be hard to tell apart, especially with color-vision deficiency. The detail panel always shows the emotion name, and the candle list shows it next to each item. If the in-scene distinction is still too weak, add a second cue (flame silhouette or halo shape), not just more saturation.

## 6. The candle

### 6.1 Anatomy

A short wax candle on a small round float (a flat wooden or paper disc), drawn in soft shapes without outlines. Parts: float, body, wick, flame, glow, reflection streak, optional smoke.

### 6.2 Remaining lifetime becomes height

Visual progress is computed on the client from `expires_at` and the server clock offset; the backend stays authoritative. Height uses a perceptual curve so a fresh candle is clearly visible and a supported one is visibly taller:

```
remaining = max(0, expires_at - serverNow)
heightFrac = 0.12 + 0.88 * sqrt(remaining / 7d)
```

With these constants a new 24 h candle is about 45% of full height, a candle with 1 h left about 19%, and a candle with 7 d left is full height. The candle never drops below the 12% stub until it goes out. Height is recalculated about once per second, not per frame, and eased between values.

### 6.3 Flame

- Shape: a soft teardrop built from one pre-rendered texture. Per-frame work is limited to scale, skew and alpha.
- Flicker: a sum of 2–3 sines with incommensurate frequencies plus a smoothed noise term. Each candle gets its own phase, so the lake never pulses in unison.
- Wind: one slow global wind value (changing over tens of seconds) leans all flames a little in the same direction. This is what makes the scene read as one place instead of many independent sprites.
- Amplitude is small. If anyone notices the flicker, it is too strong.

### 6.4 Glow and reflection

- Glow: one large, soft, tinted additive sprite behind the flame. Its radius breathes very slowly (4–7 s) and follows the flicker slightly.
- Reflection: a vertical streak under the candle, stretched and tinted, with horizontal wobble and alpha shimmer (a few Hz at most), fading with distance below the candle. It is the main water cue and replaces per-pixel reflection.
- The glow's color is the emotion color blended toward Candlelight, so no candle looks flat.

## 7. Motion

### 7.1 Ambient (always on, subtle)

| Element | Behavior | Period |
|---|---|---|
| Flames | flicker (see §6.3) | ~0.3–1.5 s mix |
| Glow | slow breathing | 4–7 s |
| Candles on water | bob a few px and drift a few px | 6–12 s, per-candle phase |
| Water ripples | two drifting tiling layers | 40–90 s per tile |
| Fog | slow lateral drift | 60–120 s |
| Stars | ~20 of them twinkle | 3–8 s |
| Fireflies | a handful of motes near the shore | long, wandering paths |

Drifting candles stay inside the lake and slow down near the shore. They never overlap in a way that hides a candle.

### 7.2 Moments (answering an action or an event)

| Moment | Behavior | Duration |
|---|---|---|
| Light a candle (own) | A spark ignites the wick, the flame opens, the glow swells once, and a soft ripple spreads on the water. The camera eases to the new candle. | ~2.5 s |
| Support a candle (own action) | A small warm mote travels from the screen edge to the candle, the glow swells, a ripple rings outward, and the candle's height eases up by the added hour. | ~1.8 s |
| Candle supported by someone else (SSE) | The glow swells once and a ripple rings outward. The camera does not move and no sound or toast appears. | ~1.2 s |
| New candle appears (SSE) | The flame ignites from nothing: glow fades in over about 1.5 s. Far away, so only a spark of light is seen. | ~1.5 s |
| Candle expires | The flame gutters (flicker amplitude rises, then falls), a thin smoke wisp rises, the glow fades, the body fades into the water. | ~4–5 s |
| Candle deleted or hidden | The same as expiry but quicker and without smoke; it just goes out. | ~1.5 s |
| Selecting a candle | The camera eases to it, the rest of the scene dims slightly (a vignette, not a blur). | ~0.8 s |

Easing: ease-in-out or a gentle spring for camera and swells, ease-out for fades. No bounce, no overshoot beyond a few percent.

### 7.3 Rules

- A single `Ticker`-driven update loop in the engine; React never re-renders per frame.
- No global entrance animations on page load beyond one: the lake fades up from black over ~1.5 s, then the UI fades in after it.
- Event bursts (many candles appearing at once, e.g. after reconnect) are coalesced: no more than a few new-candle effects per second; the rest appear without effects.

## 8. Interface

Everything is a quiet layer over the lake. There is no navigation bar, no sidebar, no cards.

### 8.1 Elements

- **Light a candle**: one small glowing circle with a label, bottom center (the one persistent control).
- **Zoom** `+` / `−` and a **find my candle** control: small, low-contrast until hovered or focused, bottom right on desktop and above the safe area on mobile.
- **Menu**: a single small control in a corner that opens language, candle list, about/privacy, and "my candles".
- **Candle detail**: when a candle is selected, its story appears as text on a soft dark scrim that fades out at its edges (no border, no box). On desktop it sits beside the candle; on mobile it rises from the bottom. It contains: the story, the emotion name, the remaining time, a **Support** action, and a quieter **Report** action. For your own candle: **Delete**, and a note on whether it is marked for preservation.
- **Light-a-candle form**: a calm full-screen or centered layer: a textarea (280-character counter shown only when near the limit), an emotion picker (seven color points, each with its name), a preservation checkbox with plain wording about what it means, and a short, honest line about public visibility and retention.
- **First visit**: no tutorial overlay. The scene is already alive, with a single line of text that fades after the first interaction.

### 8.2 Surfaces

- Panels are translucent deep navy (`Zenith` at ~80% alpha) with generous padding. No borders by default; focus rings are warm (`Candlelight`).
- Shadows, where used, are warm glows, not grey drop shadows.
- Use one corner radius for controls and avoid applying the same radius to everything; text panels may have none because they fade at the edges.
- `backdrop-filter` blur is avoided on mobile by default (GPU cost on top of the canvas); a plain translucent surface does the job.

### 8.3 Copy

Plain, quiet, sentence case. Name things by what happens. Examples (English, to be extracted into translation files from the start):

- "Light a candle"
- "Add light" for support (the result: "+1 hour")
- "This candle burns for about 23 hours."
- "This candle has gone out." (shown when the candle expired while you were reading it)
- Errors state what happened and what to do: "You've already added light to this candle." Never apologetic or vague.

Crisis support: the light-a-candle form carries a small static line with a link to local support resources, localized per language. The exact content and regions are a product decision (see §13).

## 9. Typography and languages

### 9.1 Typeface

One family. A text serif with optical sizing, made for reading on screens, so stories feel like something written, not a feed post. **Starting candidate: Newsreader** (variable, with optical size axis). Chosen to be validated in M1 against at least one alternative; its license and glyph coverage must be verified before bundling.

- Self-host the font files. Do not load from a third-party CDN: it would send each visitor's IP to another company.
- CJK and other scripts fall back to a Noto Serif subset per language (Korean, Japanese, Simplified/Traditional Chinese), loaded only when that language is selected. Prefer a system font stack as the final fallback.
- Weight 400 or heavier below 18 px, unitless line heights, `font-variant-numeric: tabular-nums` for the remaining-time text, 16 px minimum for form inputs on iOS. (See the installed `better-typography` skill.)

### 9.2 Scale (starting values)

| Role | Size | Line height |
|---|---|---|
| Story | 20 px (18 px on small phones) | 1.55 (1.7 for CJK) |
| UI label | 15–16 px | 1.4 |
| Small / meta | 13–14 px | 1.4 |
| Form title | 28 px | 1.25 |

A 280-character story is about 5–7 lines on a phone at the story size. The panel's maximum width is 60–70 characters for Latin text.

### 9.3 Internationalization constraints that affect visuals

- No user-facing text is baked into canvas textures. Everything goes through the DOM.
- Layout must tolerate strings 30–40% longer than English (German, French) and denser CJK text. No fixed-width buttons.
- Use CSS logical properties (`margin-inline`, `inset-inline`) so a right-to-left language can mirror the UI. The lake itself is never mirrored.
- Korean and Japanese text uses `word-break: keep-all` or an equivalent per-language rule where appropriate.
- Dates and durations use `Intl` (relative time formatting) so "about 23 hours" is localized. Remaining time updates about once a minute.
- Emotion names are translated; their colors are not.
- Language is chosen by browser preference first, then a menu switch, and is stored locally. The default is English.
- The 280-character limit counts graphemes (`Intl.Segmenter`), and the backend validation must use the same rule so an emoji or a Korean syllable never triggers a mismatch between client and server.

## 10. Accessibility and reduced motion

- **Canvas alternative**: a "Candle list" in the menu lists candles as real DOM items (emotion, remaining time, first line of the story, order: newest first or nearest to the center of the view). Choosing one focuses the candle exactly as a click would. Everything possible on the canvas is possible from this list, using only the keyboard.
- **Keyboard on the scene**: arrow keys pan, `+` / `−` zoom, `Tab` reaches the controls, `Esc` closes the detail panel. Focus is always visible.
- **Screen readers**: the canvas is `aria-hidden` and the list is the accessible version. Only the user's own actions are announced (a polite live region: "Your candle is lit."). Other people's candles appearing are not announced.
- **Reduced motion** (`prefers-reduced-motion: reduce`): no camera glides (jump, with a short cross-fade), no drifting or bobbing, no flame flicker beyond a very slow low-amplitude glow, no fog or water movement, and no travelling mote on support (the glow just changes). Candles still shorten over time. The user may also choose "calm mode" from the menu independently of the OS setting.
- **Contrast**: story text and UI text over the scrim must meet WCAG AA. Measure the final values; do not rely on the hex values in this document.
- **Color**: see §5.2. The color-vision check is part of M1 acceptance.
- **Touch targets**: at least 44 × 44 px for controls; candle hit areas are enlarged beyond the visible flame, especially for far (small) candles.
- **Photosensitivity**: no flashing above the safe rate. Swells are slow and eased.

## 11. Performance and battery

These are design rules; effectiveness is measured in M1, not assumed.

- **Shared textures.** Glow, flame frames, body and float parts are generated once at startup (drawn with Graphics, then baked with `generateTexture`) and shared. Emotion colors use `tint`, so a thousand candles use the same few texture sources.
- **Batch-friendly layers.** Separate layers per blend mode (§4). Avoid filters and masks on per-candle objects.
- **ParticleContainer** for fireflies, motes and smoke; hard cap on live particles per tier.
- **Culling** of off-screen candles (the PixiJS culler plugin or a manual viewport test) and **LOD** (§3.4).
- **Render group** for the world so camera movement is one matrix.
- **Filters**: none in the first pass. If a water filter is tried, set `filterArea` and test it in isolation.
- **Resolution**: cap `devicePixelRatio` at 2 on capable devices and 1.5 on low tier.
- **Rendering stops** when the tab is hidden.
- **Tiers.** The engine starts at a tier chosen from hardware hints and drops a tier if the measured frame time stays high for a few seconds:

| Tier | Differences |
|---|---|
| High | Everything in this document |
| Medium | Static fog, fewer particles, water motion at half rate, reflections only for near and mid candles |
| Low | Static water, no particles, 30 fps cap, shared (not per-candle) flicker frames, DPR 1–1.5, "calm" look |

- **Measurement harness (M1).** `?count=50|100|500|1000` generates mock candles; an overlay shows frame time (p50, p95), draw calls and candle count. Results are recorded in `docs/` with the device, browser and tier; no claim is made before then. Test at least one real mid-range phone, not only a desktop.

## 12. Assets

- No image assets are required for M1. Gradients, glow, flame, float, shore, fog and ripple textures are generated procedurally at load and baked to textures. This keeps the bundle small and makes the palette a single source of truth.
- If hand-made art is later added (for example, a richer shoreline), it ships as compressed textures in a single atlas.
- All visual constants (palette, depth curve, timings, tier limits) live in one tokens module in the engine so they are tunable in one place.

## 13. Open questions

1. **Placement of a new candle.** The server assigns positions, but "light a candle" feels best when the new candle appears near where the user is looking. Proposal: the client sends its view center as a hint and the server picks a free spot near it. This changes the API and needs a decision before M2.
2. **Crisis resources.** Which regions and languages get a support line on the form, and who maintains the list.
3. **Sound.** Out of scope for the MVP. If added later, it is off by default and independent of motion preferences.
4. **Lake size and density.** Resolved by M1 experiments (§3.1).
5. **Typeface.** Confirm the family against alternatives, including CJK pairing, once a real screen is available.

## 14. M1 acceptance checklist

- [ ] The scene feels calm and intimate on first load (judged by the owner, on a phone and a desktop).
- [ ] Pan and zoom work with mouse, touch (pinch) and keyboard, and stay inside the lake.
- [ ] Candles at all LOD tiers look consistent; the transition between tiers is not visible.
- [ ] All seven emotions are distinguishable in-scene, or a second cue has been added; checked with a color-vision simulation.
- [ ] Light, support, extend, expire and delete moments behave as in §7.2, using mock data.
- [ ] Reduced-motion mode follows §10.
- [ ] Candle list gives the same functions as the canvas, keyboard only.
- [ ] A language switch changes all UI text (at least English plus one CJK language) without layout breakage.
- [ ] Frame-time results for 50 / 100 / 500 / 1,000 candles are recorded on at least one desktop and one phone.

## 15. As built in M1

What the prototype actually does where it differs from, or adds to, the sections above. Values live in `frontend/src/engine/tokens.ts`.

**World and camera**
- The camera may look further above the far shore than at the other sides (`marginTop` 420, others 200), so the sky and stars take part of the screen at the far shore. With a symmetric margin only a thin strip of sky was reachable.
- Only the sky and stars use parallax (0.15). The far hills, shore and water are locked to the world, so the horizon stays consistent with candle positions. Foreground fog uses 1.2 as planned. (§3.2 listed ~0.4 for the shore.)
- Inertia decays with a 450 ms time constant, so a fling comes to rest within about 2 s.
- Level of detail uses the candle's nominal full height, not its current burn height, so a nearly spent candle does not change detail level. The far level also draws a reflection streak at the "high" tier.
- Candle drift is a bounded sine (about 6 units) rather than shore-aware, so spacing is preserved by construction.

**Scene**
- Layers as in §4, in this order: sky and stars (screen space), the world (water, shore land with an irregular shoreline, reeds, hills with tree spikes, then reflections, candle bodies, glows and flames, effects), and a foreground of fog puffs plus a vignette. Gradients come from a 2D canvas; hard shapes from `Graphics`.
- Selection does not blur or vignette the scene. The selected candle swells and brightens and the rest dim by 45%.

**Candle**
- Glow 320, flame 16 by 32, body 16 by 46, float 34 by 12, reflection 24 by 120 (world units at depth scale 1). These were enlarged after the first screenshots, which looked like thin white sticks.
- Moments follow §7.2: ignite 2.5 s (own) or 1.5 s (others), swell 1.2 s (others) or a mote plus swell of 1.8 s (own), expiry 4.5 s with smoke, deletion 1.5 s. At most 3 ignite effects and 3 swell effects start per second; repeated supports on one candle within a second merge into one swell.
- `onExpire` fires when the going-out animation starts.

**Interface**
- Detail panel: fixed at the bottom left on desktop and a bottom sheet on phones, not anchored to the candle. It fades at the edges (no box, no border).
- Dialogs use the native `<dialog>`. The menu holds language, calm mode, the candle list, "my candles" and About.
- Calm mode (menu switch, or the OS reduced-motion setting) turns off camera glides, drift and bob, fog and water motion, the travelling mote, ripples and fireflies, leaves a very faint flame glow, and shortens interface animations to almost nothing.
- No support counts are shown anywhere.

**Text**
- Newsreader Variable with Noto Serif KR Variable for Korean, both OFL-1.1, self-hosted via `@fontsource-variable/*`. The phone comparison with another serif was not done.
- Colours: `META_TEXT` `#9AA6D4` and `ERROR_TEXT` `#FF9A8A`; tests check WCAG AA for text on panels and sheets against the brightest scene colour, and that `global.css` variables match the tokens.

**Quality tiers (§11)**
- Starting tier from `hardwareConcurrency` and `deviceMemory` (unknown means high). The governor lowers the tier when the 95th percentile frame time over 3 s is above 25 ms, waits 5 s between drops, and never raises it. `?tier=` and `?auto=0` override.

**Known tuning notes**
- At 1,000 candles in the whole-lake view the additive glows merge into a bright wash.
- Moment timings and intensity were not judged by feel.
- Colour-vision result for the seven emotions: see below.

**Colour-vision result (Chrome's vision-deficiency emulation, seven candles side by side).** Under red-green deficiencies Peace, Love and Healing collapse into grey-white, Hope and Gratitude into one yellow, and Comfort and Remembrance into one blue; with no colour vision all seven look alike. Colour alone cannot carry the emotion in the scene. Panels, the form and the list always show the emotion name, so no information is lost, but a second in-scene cue (flame or halo shape, or a small glyph) is recommended if emotion should be readable at a glance. Not implemented.
