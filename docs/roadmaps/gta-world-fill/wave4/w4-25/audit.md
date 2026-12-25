# W4-25 canvas audit: Gnome Theft Auto, iOS Safari canvas memory

Background: PR #398 (`ffe08bb6`) added `games/gnome-theft-auto/src/canvasMemory.ts`. On a coarse pointer (phones) text canvases are painted at half scale (`TEXT_CANVAS_SCALE`), sign atlases and speech bubbles are painted only when first drawn (`lazyCanvasTexture`), and a canvas texture drops its pixels once three.js has uploaded them (`releaseCanvasAfterUpload`). iOS Safari kills a tab whose canvases exceed its pixel budget, so the audit lists every canvas-creating file under `src/`, found by grepping `createElement('canvas')` and `new OffscreenCanvas`, and checks it against that guard.

Columns: Guard = how the file reaches the guard (direct import of `canvasMemory`, a helper, or none). Phone size = what a phone creates, after this change (before in brackets where it changed). When = load (at game start) or demand (first sight, when a screen opens).

`src/canvasMemory.ts` itself is the guard. `ambientGnomes.ts` and `pardonlin/town.ts` were guarded by #398 (`lazyCanvasTexture`, half scale); `homes/pieces.ts` was guarded by half scale and release only (see the finding below).

## Guarded in W4-25 (were unguarded or only half guarded, over 256 x 256 px)

| File | Canvas | Phone size before | Phone size after | When | Guard now |
|---|---|---|---|---|---|
| `homes/pieces.ts` | name plates (`textPlate`), 429 at load | 429 plates, 13.4 MP, painted at load (half scale and release were there, but only a rendered plate releases) | painted on first draw (`lazyCanvasTexture`), half scale | load, now demand | direct |
| `brands/signTexture.ts` | `signTexture`, 23 brand and fuel signs, `pxPerUnit` 256 | full scale, 3.5 MP | half scale, release: 0.8 MP | load | direct |
| `towers/signAtlas.ts` | sign atlas | 1024 x 1024 | 512 x 512, release | load | direct |
| `towers/facadeAtlas.ts` | day and glow atlases | 2 x 1024 x 1024 | 2 x 512 x 512, release | load | direct |
| `shops/fronts.ts` | shop signs 1024 x 280, window cards 700 x 400 | 1.13 MP | half scale, signs release (cards are repainted day and night, they keep their pixels) | load | direct |
| `brands.ts` | billboard textures, 15 x 512 x 256 | 1.97 MP | half scale, release: 0.39 MP | load | direct |
| `cityScenery/decals.ts` | road marking atlas 1024 x 1024 | 1.05 MP | 512 x 512, release | load | direct |
| `pardonlin/ground.ts` | 6 paving tiles 512 x 512 | 1.57 MP | 256 x 256 each, release | load | direct |
| `lockup/marking.ts` | bay 512 x 384, board 512 x 160 | 0.28 MP | half scale, release | load | direct |
| `gunStore.ts` | name plate 1024 x 128 | 0.13 MP | half scale, release | load | direct |
| `skyTraffic/banner.ts` | ad cloth 1280 x 256 each, cached (an LRU of ads) | full scale | half scale, release (`drawAd` now lays out in `SKY.adCanvasW x H`, not the canvas size) | demand | direct |
| `glazeStage.ts` | sign text 512 x 150 | 76 k px | half scale, release | load | direct |
| `interiors/kit.ts` | interior plates, `layoutPlate` size | full scale, kept | half scale, release | demand (interior opens) | direct |
| `workplaces/comedy/runtime.ts` | poster 512 x about 300 | full scale, kept | half scale, release | demand (a shift) | direct |
| `gnomlet/apps/gnomeyBird.ts` | the app's screen, CSS size x dpr 2 | up to about 0.9 MP | at most 1 MP on phones (`canvasDpr`); unchanged otherwise | demand (app open) | direct (`canvasDpr`) |
| `home/decorUi.ts` | floor plan, CSS size x device pixel ratio (3 on iPhone) | about 2 MP | at most 1 MP on phones (`canvasDpr`) | demand (decorating) | direct (`canvasDpr`) |

## Already guarded by #398

| File | Phone size | When | Guard |
|---|---|---|---|
| `ambientGnomes.ts` | speech bubbles, lazy, 1 x 1 until drawn | demand | direct (`lazyCanvasTexture`) |
| `pardonlin/town.ts` | sign atlas, half scale, lazy | demand | direct (`lazyCanvasTexture`, `TEXT_CANVAS_SCALE`) |

## Not guarded, and small (at most 256 x 256 px = 65,536 px, or a dev tool)

| File | Canvas | Size | When |
|---|---|---|---|
| `atmosphere.ts` | mote atlas | 128 x 128 | load |
| `biomes.ts` | van trim | 256 x 64 | load |
| `briefing/portrait.ts` | 2D portrait | 128 x 128 | demand |
| `campus/field.ts` | oil blot | 64 x 64 | demand |
| `capwood/run.ts` | ripple, bed strip | 128 x 128, 64 x 4 | load |
| `coast/deckKit.ts` | planks, decking | 1024 x 8, 2048 x 16 (32 k px) | load |
| `coast/nightLights.ts` | light pool | 128 x 128 | load |
| `country/trellisLife.ts` | smoke puff | 64 x 64 | demand |
| `critters/snowcap.ts` | puffs | 64 x 64 | demand |
| `districts.ts` | welcome boards, 4 | 512 x 128 each (65.5 k px) | load |
| `fire/view.ts` | soft flame | 64 x 64 | demand |
| `hud.ts` | minimap picture, shade grids, 512 px map tiles | 2048 x 2048 cap on the minimap picture (4.2 MP, the largest canvas left), 900 x 900 and 450 x 450 shade grids, 512 x 512 tiles (up to 64) in the big map | load (picture), demand (tiles) |
| `pardonlin/nightGlow.ts` | pool, pane | 128 x 128, 64 x 128 | load |
| `quests/cutscene.ts` | wanted poster | 128 x 168 | demand |
| `quests/quests.ts` | letter badges, 142 | 64 x 64 each | load |
| `rampSkins.ts` | wheelchair mark | 256 x 256 | load |
| `remotes.ts` | name pill per remote player | about 300 x 56 | demand |
| `testing/equipSheet.ts` | dev contact sheet | `size` | dev tool, never on a phone |
| `textures.ts` | 15 ground tiles | 256 x 256 each (0.98 MP together) | load |
| `wake.ts` | foam | 64 x 64 | demand |
| `waterMesh.ts` | flow, 2 | 128 x 128 | load |
| `weather/render.ts` | flake, puff | 32 x 32, 128 x 128 | demand |
| `winter/slopeLife.ts` | puff | 64 x 64 | demand |
| `world.ts` | window grid | 256 x 256 | load |

`hud.ts` reads `(pointer: coarse)` itself and already sizes its map picture for phones (`MAP_BG_MAX_PX`, a comment calls it a phone-sized texture); at 7200 m the picture is already 0.28 px per metre, so it was left alone.

## Findings

1. #398 guarded `homes/pieces.ts` by half scale and release after upload, but release only runs once three.js uploads the texture, which happens when the plate is first in view. All 429 plates were painted at load, so 13.4 MP of pixels sat in memory at the end of load on a phone. They are now lazy.
2. The sign and atlas textures named in the task were all unguarded: `brands/signTexture.ts` (3.5 MP for 23 signs), `towers/facadeAtlas.ts` (2 MP), `towers/signAtlas.ts` (1 MP), `shops/fronts.ts` (1.1 MP).
3. The canvases that are small and unguarded add up to under 3 MP and are listed in `src/canvasMemory/guard.test.ts` (`SMALL`); adding a canvas over 256 x 256 px without importing `canvasMemory` fails that test.
4. Desktop is unchanged: `TEXT_CANVAS_SCALE` is 1 and `canvasDpr` returns its input unless the pointer is coarse; `lazyCanvasTexture` paints at once there.
