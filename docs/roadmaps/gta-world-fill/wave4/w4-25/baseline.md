# W4-25 baseline: canvases at game load on a phone

Measured with `node tools/gta-canvas-probe.mjs 390x844 1 25` (dev server on port 9801, headless Edge via puppeteer-core, 390 x 844, touch and mobile emulation, so `(pointer: coarse)` is true; 25 s after `window.__gta.player` exists). The probe wraps `document.createElement('canvas')` and `OffscreenCanvas` before the page loads and sums `width * height` of every canvas it saw at the end, so a released canvas counts as 1 x 1 and a canvas not yet painted by `lazyCanvasTexture` also counts as 1 x 1. (three.js's own WebGL canvas is not in the sum; it is created by three, not by `createElement` in game code.)

The baseline was taken on `gta-wave-3` (`0d2ce542`) before any change.

| | Canvases | Over 256 x 256 px | Pixels | Megapixels |
|---|---|---|---|---|
| Phone, before | 1431 | 75 | 33,673,098 | 33.67 |
| Phone, after | 1433 | 7 | 9,477,691 | 9.48 |
| Desktop 1280 x 720, mouse, after (unchanged by design) | 1432 | 1139 | 195,793,277 | 195.79 |

Pixels by source on the phone, before (top):

| Source | Canvases | Pixels |
|---|---|---|
| `homes/pieces` | 429 | 13,401,100 |
| `hud` | 5 | 5,261,020 |
| `brands/signTexture` | 23 | 3,534,894 |
| `towers/facadeAtlas` | 2 | 2,097,152 |
| `brands` | 15 | 1,966,080 |
| `pardonlin/ground` | 6 | 1,572,864 |
| `shops/fronts` | 4 | 1,133,440 |
| `towers/signAtlas` | 1 | 1,048,576 |
| `cityScenery/decals` | 1 | 1,048,576 |
| `textures` | 15 | 983,040 |

After (top): `hud` 5,261,020 (the minimap, left alone), `textures` 983,040 (256 x 256 tiles), `brands/signTexture` 799,246, `quests/quests` 581,632, `brands` 393,219, `pardonlin/ground` 393,216, `shops/fronts` 283,360, `homes/pieces` 45,000 (the plates drawn so far).

The count stays near 1430 because a lazy or released canvas still exists (1 x 1); it holds no pixels. The count does not matter to iOS, the pixels do.

Largest canvases left on the phone: 2048 x 2048 (hud minimap), 900 x 900 and 450 x 450 (hud shade grids), 512 x 140 (shop signs), 350 x 200 (window cards), 256 x 256 (ground tiles).

The desktop total is the old problem the guard was built for (around 300 MP in #398); it does not hit a desktop browser's limit and was not touched.
