# Prefab sprite baker

Goal: bake 2D sprites of any `@lawn/prefabs` prefab once, keep them in memory, and run them through a style shader
(plain, toon, ink = black-and-white cel with outline, pixel art, mono; outline, bands, saturation and crease lines
tunable). Turntable sprite sheets for animated sprites. First user: the GnomeZ 3 bag icons, with a Look button.

Foundation (done by the planner, one commit): `packages/prefabs/src/sprite/types.ts` (styles, presets,
`resolveSpriteStyle`, `spriteKey`), stubs `sprite/styles.ts` and `sprite/bake.ts`, exports in `src/index.ts`.

| Epic | Done when | Issues |
|---|---|---|
| 1. Baker, shader, bag | `npm test -w packages/prefabs`, `npm run build -w games/gnomez-3`, smoke on the bag | 3 (A bake, B styles, C bag) |

Online: not affected (icons are local UI). Mobile: the Look button is a 44 px target in the bag header.

## Issues

### Issue A

~~~~text
Epic: 1 (Baker, shader, bag). Issue A: the sprite baker
Depends on: none

## Environment
- Working directory: C:/Users/cpsai/orca/workspaces/lawn-gnome-panic/frogfish (a git worktree; do not cd elsewhere). Git Bash: if `node` is not found, `export PATH="/c/Program Files/nodejs:$PATH"`. `npm install` is already done.
- three.js version is 0.187.0 (`import * as THREE from 'three'`).
- Two other workers are editing other files at the same time (packages/prefabs/src/sprite/bake.ts, packages/prefabs/src/sprite/styles.ts, games/gnomez-3/src/ui/inventoryPanel.ts: one each). Only touch the files listed under Change. Keep every exported signature of your stub file exactly as it is, so the others still type-check.
- Do not commit, do not open PRs, do not start dev servers.

## Contract (already in the repo, do not edit): packages/prefabs/src/sprite/types.ts
Exports: `SpriteStyleName = 'plain'|'toon'|'ink'|'pixel'|'mono'`, `SPRITE_STYLE_NAMES`, `SpriteStyle` (name, outline?, outlineColor?, pixelSize?, bands?, saturation?, creases?), `ResolvedSpriteStyle = Required<SpriteStyle>`, `SPRITE_STYLES` presets, `resolveSpriteStyle(style?)`, `spriteStyleKey(resolved)`, `SpriteOptions { size?=64; style?; tint?: Swatch|number; yaw?=35; variant? }`, `SpriteSheetOptions extends SpriteOptions { frames?=8 }`, `SpriteSheet { canvas: HTMLCanvasElement; frames: number; frameSize: number }`, `spriteKey(id, opts)` (the cache key of one sprite). Read the file for the exact field docs.

Stub signatures (packages/prefabs/src/sprite/styles.ts):
```ts
export const STYLE_MODE: Record<ResolvedSpriteStyle['name'], number> = { plain: 0, toon: 1, ink: 2, pixel: 3, mono: 4 };
export function createStyleMaterial(): THREE.ShaderMaterial;
export function applyStyleUniforms(mat: THREE.ShaderMaterial, style: ResolvedSpriteStyle, color: THREE.Texture, normal: THREE.Texture, size: number): void;
```
Stub signatures (packages/prefabs/src/sprite/bake.ts):
```ts
export function bakePrefabSprite(idOrDef: string | PrefabDef, opts?: SpriteOptions): HTMLCanvasElement | null;
export function prefabSprite(idOrDef: string | PrefabDef, opts?: SpriteOptions): string | null;
export function prefabSpriteElement(id: string | undefined, fallbackEmoji: string, px?: number, opts?: Omit<SpriteOptions, 'size'>): HTMLElement;
export function prefabSpriteSheet(idOrDef: string | PrefabDef, opts?: SpriteSheetOptions): SpriteSheet | null;
export function prewarmPrefabSprites(ids: readonly string[], opts?: SpriteOptions & { chunkSize?: number }): () => void;
export function clearPrefabSprites(): void;
```
All of these are re-exported from `@lawn/prefabs` (packages/prefabs/src/index.ts).

How the two halves meet: bake.ts renders the prefab into two offscreen render targets of `size` x `size`: a COLOUR pass (lit model, `texture.colorSpace = THREE.SRGBColorSpace`, so sampling it in a shader gives LINEAR colour; alpha 1 on the model, 0 on background) and a NORMAL pass (`scene.overrideMaterial = new THREE.MeshNormalMaterial()`, linear, NearestFilter; rgb = view-space normal * 0.5 + 0.5, alpha 1 on the model, 0 on background). It then calls `applyStyleUniforms(mat, style, colorTarget.texture, normalTarget.texture, size)` and draws a fullscreen quad (`new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat)` seen by `new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)`) into the renderer's own canvas (render target null). The renderer is created with `{ alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true }` and `outputColorSpace = THREE.SRGBColorSpace`; the shader writes straight (not premultiplied) alpha and ends with `#include <colorspace_fragment>` to encode linear to sRGB.


## Goal
`packages/prefabs/src/sprite/bake.ts` really bakes: any prefab becomes a styled 2D sprite (canvas / data URL / <img>), cached in memory, plus turntable sprite sheets and idle-time prewarming.

## Read first
- packages/prefabs/src/icon.ts: the existing one-off icon renderer. Copy its renderer setup, lights, framing (bounding sphere, `tall` diagonal rule, camera direction), WebP-vs-PNG probe, and the prewarm/idle-chunk and `prefabIconElement` patterns. Do NOT edit icon.ts.
- packages/prefabs/src/sprite/types.ts: the contract.
- packages/prefabs/src/sprite/bake.ts: your stub.

## Change
- packages/prefabs/src/sprite/bake.ts (only this file):
  - Lazy `setup()`: one offscreen `THREE.WebGLRenderer({ canvas: document.createElement('canvas'), alpha: true, antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true })` in try/catch (null without WebGL; then every function returns null / the emoji span). `setClearColor(0x000000, 0)`, `outputColorSpace = THREE.SRGBColorSpace`. A scene with the same HemisphereLight + DirectionalLight as icon.ts, a `PerspectiveCamera(30, 1, 0.01, 100)`, one `MeshNormalMaterial`, the post scene (fullscreen quad + ortho camera as described above) using one `createStyleMaterial()` from './styles'.
  - Render targets cached per size in a `Map<number, { color: THREE.WebGLRenderTarget; normal: THREE.WebGLRenderTarget }>`: color = `new THREE.WebGLRenderTarget(size, size, { samples: 4, colorSpace: THREE.SRGBColorSpace })`; normal = `new THREE.WebGLRenderTarget(size, size, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })`. Color target filters: LinearFilter for all styles is fine.
  - `bakePrefabSprite(idOrDef, opts)`: resolve def (`getPrefab` from '../registry' for strings); `style = resolveSpriteStyle(opts.style)`; `key = spriteKey(def.id, opts)`; return cached canvas if present. Otherwise build with `buildPrefab(def, { tint: opts.tint, shadows: false, lights: false })` (from '../build'), pivot/frame exactly as icon.ts, BUT leave room for the outline: `pad = style.outline * (style.name === 'pixel' ? style.pixelSize : 1) + 1` pixels; multiply the camera distance by `1 + (4 * pad) / size`. Render: `r.setRenderTarget(color); r.clear(); r.render(scene, camera)`; then `scene.overrideMaterial = normalMat; r.setRenderTarget(normal); r.clear(); r.render(scene, camera); scene.overrideMaterial = null`; then `r.setRenderTarget(null)`, `r.setSize(size, size, false)` (only when it changed), `applyStyleUniforms(mat, style, color.texture, normal.texture, size)`, `r.render(postScene, postCamera)`. Copy into a new 2D canvas (`out.getContext('2d')!.drawImage(r.domElement, 0, 0)`), remove the pivot from the scene, cache the canvas in a `Map<string, HTMLCanvasElement>` and return it.
  - `prefabSprite`: data URL of the baked canvas (WebP when supported, else PNG, same probe as icon.ts), cached in its own `Map<string, string>` by the same key.
  - `prefabSpriteElement(id, fallbackEmoji, px = 24, opts = {})`: `prefabSprite(id, { ...opts, size: Math.max(32, Math.ceil(px * 2)) })`; on null return the emoji `<span class="prefab-icon">` (fontSize px, lineHeight 1) else an `<img class="prefab-icon">` with alt = emoji, draggable false, width/height px, display block, pointer-events none. Add `style.imageRendering = 'pixelated'` when the resolved style is 'pixel'. Wrap the whole body in try/catch falling back to the span.
  - `prefabSpriteSheet(idOrDef, opts)`: frames = max(1, opts.frames ?? 8); frame i uses `yaw = (opts.yaw ?? 35) + i * 360 / frames`; bake each with `bakePrefabSprite`, draw into one canvas `frames*size` wide, `size` tall; cache by `spriteKey(id, opts) + '|sheet' + frames`. Return `{ canvas, frames, frameSize: size }` or null.
  - `prewarmPrefabSprites(ids, opts)`: same idle-chunk scheduler as `prewarmPrefabIcons` (chunkSize default 4), calling `prefabSprite(id, opts)` per id; returns cancel.
  - `clearPrefabSprites()`: clear both caches and the sheet cache.

## Done when
- `npm run typecheck -w packages/prefabs` passes.
- `npm test -w packages/prefabs` passes.
- No other file changed (`git status`).

## Out of scope
icon.ts, styles.ts (the shader is another worker's), types.ts, index.ts, any game. No tests needed (no WebGL in vitest).
~~~~

### Issue B

~~~~text
Epic: 1 (Baker, shader, bag). Issue B: the style shader
Depends on: none

## Environment
- Working directory: C:/Users/cpsai/orca/workspaces/lawn-gnome-panic/frogfish (a git worktree; do not cd elsewhere). Git Bash: if `node` is not found, `export PATH="/c/Program Files/nodejs:$PATH"`. `npm install` is already done.
- three.js version is 0.187.0 (`import * as THREE from 'three'`).
- Two other workers are editing other files at the same time (packages/prefabs/src/sprite/bake.ts, packages/prefabs/src/sprite/styles.ts, games/gnomez-3/src/ui/inventoryPanel.ts: one each). Only touch the files listed under Change. Keep every exported signature of your stub file exactly as it is, so the others still type-check.
- Do not commit, do not open PRs, do not start dev servers.

## Contract (already in the repo, do not edit): packages/prefabs/src/sprite/types.ts
Exports: `SpriteStyleName = 'plain'|'toon'|'ink'|'pixel'|'mono'`, `SPRITE_STYLE_NAMES`, `SpriteStyle` (name, outline?, outlineColor?, pixelSize?, bands?, saturation?, creases?), `ResolvedSpriteStyle = Required<SpriteStyle>`, `SPRITE_STYLES` presets, `resolveSpriteStyle(style?)`, `spriteStyleKey(resolved)`, `SpriteOptions { size?=64; style?; tint?: Swatch|number; yaw?=35; variant? }`, `SpriteSheetOptions extends SpriteOptions { frames?=8 }`, `SpriteSheet { canvas: HTMLCanvasElement; frames: number; frameSize: number }`, `spriteKey(id, opts)` (the cache key of one sprite). Read the file for the exact field docs.

Stub signatures (packages/prefabs/src/sprite/styles.ts):
```ts
export const STYLE_MODE: Record<ResolvedSpriteStyle['name'], number> = { plain: 0, toon: 1, ink: 2, pixel: 3, mono: 4 };
export function createStyleMaterial(): THREE.ShaderMaterial;
export function applyStyleUniforms(mat: THREE.ShaderMaterial, style: ResolvedSpriteStyle, color: THREE.Texture, normal: THREE.Texture, size: number): void;
```
Stub signatures (packages/prefabs/src/sprite/bake.ts):
```ts
export function bakePrefabSprite(idOrDef: string | PrefabDef, opts?: SpriteOptions): HTMLCanvasElement | null;
export function prefabSprite(idOrDef: string | PrefabDef, opts?: SpriteOptions): string | null;
export function prefabSpriteElement(id: string | undefined, fallbackEmoji: string, px?: number, opts?: Omit<SpriteOptions, 'size'>): HTMLElement;
export function prefabSpriteSheet(idOrDef: string | PrefabDef, opts?: SpriteSheetOptions): SpriteSheet | null;
export function prewarmPrefabSprites(ids: readonly string[], opts?: SpriteOptions & { chunkSize?: number }): () => void;
export function clearPrefabSprites(): void;
```
All of these are re-exported from `@lawn/prefabs` (packages/prefabs/src/index.ts).

How the two halves meet: bake.ts renders the prefab into two offscreen render targets of `size` x `size`: a COLOUR pass (lit model, `texture.colorSpace = THREE.SRGBColorSpace`, so sampling it in a shader gives LINEAR colour; alpha 1 on the model, 0 on background) and a NORMAL pass (`scene.overrideMaterial = new THREE.MeshNormalMaterial()`, linear, NearestFilter; rgb = view-space normal * 0.5 + 0.5, alpha 1 on the model, 0 on background). It then calls `applyStyleUniforms(mat, style, colorTarget.texture, normalTarget.texture, size)` and draws a fullscreen quad (`new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat)` seen by `new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)`) into the renderer's own canvas (render target null). The renderer is created with `{ alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true }` and `outputColorSpace = THREE.SRGBColorSpace`; the shader writes straight (not premultiplied) alpha and ends with `#include <colorspace_fragment>` to encode linear to sRGB.


## Goal
`packages/prefabs/src/sprite/styles.ts` holds a real post-process ShaderMaterial that turns the colour + normal passes into plain, toon, ink (black-and-white cel shading with outline and hatching), pixel-art and mono sprites.

## Read first
- packages/prefabs/src/sprite/types.ts: style fields and presets.
- packages/prefabs/src/sprite/styles.ts: your stub.

## Change
- packages/prefabs/src/sprite/styles.ts:
  - `createStyleMaterial()`: `new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, depthTest: false, depthWrite: false, transparent: false, blending: THREE.NoBlending })` with uniforms (exact names): `uColor` (sampler, value null), `uNormal` (sampler, null), `uSize` (float px, 64), `uMode` (int, 0), `uOutline` (float, 0), `uOutlineColor` (`new THREE.Color(0, 0, 0)`), `uPixelSize` (float, 1), `uBands` (float, 0), `uSaturation` (float, 1), `uCreases` (float, 0).
  - Vertex shader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`
  - `applyStyleUniforms(mat, style, color, normal, size)`: set uColor = color, uNormal = normal, uSize = size, uMode = STYLE_MODE[style.name], uOutline = style.outline, uOutlineColor via `.value.setHex(style.outlineColor)` (THREE.Color converts sRGB hex to linear), uPixelSize = style.pixelSize, uBands = style.bands, uSaturation = style.saturation, uCreases = style.creases.
  - Fragment shader (GLSL ES 1 style: `texture2D`, `gl_FragColor`; loops need constant bounds), in this order:
    1. Grid: `float step = (uMode == 3 ? uPixelSize : 1.0) / uSize;` For pixel mode snap `uv = (floor(vUv * uSize / uPixelSize) + 0.5) * uPixelSize / uSize`, else `uv = vUv`.
    2. `vec4 c = texture2D(uColor, uv);` (linear colour, alpha 0..1).
    3. Outside the model (`c.a < 0.5`): if `uOutline > 0.0`, loop `i, j` from -4 to 4 (const), skip when `length(vec2(i, j)) > uOutline + 0.01`, and if `texture2D(uColor, uv + vec2(i, j) * step).a > 0.5` output `vec4(uOutlineColor, 1.0)`. Otherwise output `vec4(0.0)` for toon/ink/pixel; for plain/mono output c unchanged with its alpha (keeps soft edges). Then `#include <colorspace_fragment>` and return (structure the code so the include runs once at the end: compute a `vec4 outc` and assign gl_FragColor at the end).
    4. Saturation: `float lum = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722)); c.rgb = mix(vec3(lum), c.rgb, uSaturation);`
    5. Quantise in gamma space (`g = pow(c.rgb, vec3(1.0 / 2.2))`, back with `pow(g, vec3(2.2))`), only when `uBands > 0.0`:
       - toon (1): quantise brightness and keep hue: `float v = max(max(g.r, g.g), g.b); float vq = ceil(v * uBands) / uBands; g *= vq / max(v, 1e-4);`
       - ink (2): `float l = dot(g, vec3(0.2126, 0.7152, 0.0722)); float b = floor(l * uBands); float shade = b / max(uBands - 1.0, 1.0);` grey = mix(0.0, 1.0, shade) with the lightest band pure white (paper) and band 0 dark grey 0.18; on band 0 add hatching: `if (mod(gl_FragCoord.x + gl_FragCoord.y, 4.0) < 1.5) grey = 0.0;`. g = vec3(grey).
       - pixel (3): per channel `g = floor(g * uBands + 0.5) / uBands`.
    6. Creases (toon/ink only, when `uCreases > 0.0`): `vec3 n = texture2D(uNormal, uv).rgb * 2.0 - 1.0;` for the 4 neighbours at `± step` in x and y whose normal-pass alpha > 0.5, `edge = max(edge, 1.0 - dot(n, nn))`. If `edge > mix(0.9, 0.15, uCreases)` the pixel becomes `uOutlineColor`.
    7. Alpha: toon/ink/pixel output alpha 1.0 (hard edges); plain/mono keep c.a.
    8. `gl_FragColor = outc; #include <colorspace_fragment>`
- packages/prefabs/src/sprite/styles.test.ts (new, vitest, no WebGL needed): `createStyleMaterial()` has every uniform listed above; after `applyStyleUniforms(mat, resolveSpriteStyle('ink'), new THREE.Texture(), new THREE.Texture(), 128)`, uMode is 2, uSize 128, uOutline 2, uBands 3, uSaturation 0; `uOutlineColor.value.getHex()` equals the style's outlineColor; with 'pixel' uPixelSize is 4; the fragment shader string contains `colorspace_fragment`. Also test `resolveSpriteStyle({ name: 'toon', outline: 0 })` keeps the toon bands but outline 0, and that `spriteKey('x', { style: 'ink' }) !== spriteKey('x', { style: 'toon' })`.

## Done when
- `npm run typecheck -w packages/prefabs` and `npm test -w packages/prefabs` pass.
- Only styles.ts and styles.test.ts changed.

## Out of scope
bake.ts (another worker renders the passes and draws the quad), icon.ts, types.ts, index.ts, any game.
~~~~

### Issue C

~~~~text
Epic: 1 (Baker, shader, bag). Issue C: GnomeZ 3 bag uses styled sprites
Depends on: none (the baker is a stub while you work: `prefabSpriteElement` returns the emoji span until the other worker lands; that is expected)

## Environment
- Working directory: C:/Users/cpsai/orca/workspaces/lawn-gnome-panic/frogfish (a git worktree; do not cd elsewhere). Git Bash: if `node` is not found, `export PATH="/c/Program Files/nodejs:$PATH"`. `npm install` is already done.
- three.js version is 0.187.0 (`import * as THREE from 'three'`).
- Two other workers are editing other files at the same time (packages/prefabs/src/sprite/bake.ts, packages/prefabs/src/sprite/styles.ts, games/gnomez-3/src/ui/inventoryPanel.ts: one each). Only touch the files listed under Change. Keep every exported signature of your stub file exactly as it is, so the others still type-check.
- Do not commit, do not open PRs, do not start dev servers.

## Contract (already in the repo, do not edit): packages/prefabs/src/sprite/types.ts
Exports: `SpriteStyleName = 'plain'|'toon'|'ink'|'pixel'|'mono'`, `SPRITE_STYLE_NAMES`, `SpriteStyle` (name, outline?, outlineColor?, pixelSize?, bands?, saturation?, creases?), `ResolvedSpriteStyle = Required<SpriteStyle>`, `SPRITE_STYLES` presets, `resolveSpriteStyle(style?)`, `spriteStyleKey(resolved)`, `SpriteOptions { size?=64; style?; tint?: Swatch|number; yaw?=35; variant? }`, `SpriteSheetOptions extends SpriteOptions { frames?=8 }`, `SpriteSheet { canvas: HTMLCanvasElement; frames: number; frameSize: number }`, `spriteKey(id, opts)` (the cache key of one sprite). Read the file for the exact field docs.

Stub signatures (packages/prefabs/src/sprite/styles.ts):
```ts
export const STYLE_MODE: Record<ResolvedSpriteStyle['name'], number> = { plain: 0, toon: 1, ink: 2, pixel: 3, mono: 4 };
export function createStyleMaterial(): THREE.ShaderMaterial;
export function applyStyleUniforms(mat: THREE.ShaderMaterial, style: ResolvedSpriteStyle, color: THREE.Texture, normal: THREE.Texture, size: number): void;
```
Stub signatures (packages/prefabs/src/sprite/bake.ts):
```ts
export function bakePrefabSprite(idOrDef: string | PrefabDef, opts?: SpriteOptions): HTMLCanvasElement | null;
export function prefabSprite(idOrDef: string | PrefabDef, opts?: SpriteOptions): string | null;
export function prefabSpriteElement(id: string | undefined, fallbackEmoji: string, px?: number, opts?: Omit<SpriteOptions, 'size'>): HTMLElement;
export function prefabSpriteSheet(idOrDef: string | PrefabDef, opts?: SpriteSheetOptions): SpriteSheet | null;
export function prewarmPrefabSprites(ids: readonly string[], opts?: SpriteOptions & { chunkSize?: number }): () => void;
export function clearPrefabSprites(): void;
```
All of these are re-exported from `@lawn/prefabs` (packages/prefabs/src/index.ts).

How the two halves meet: bake.ts renders the prefab into two offscreen render targets of `size` x `size`: a COLOUR pass (lit model, `texture.colorSpace = THREE.SRGBColorSpace`, so sampling it in a shader gives LINEAR colour; alpha 1 on the model, 0 on background) and a NORMAL pass (`scene.overrideMaterial = new THREE.MeshNormalMaterial()`, linear, NearestFilter; rgb = view-space normal * 0.5 + 0.5, alpha 1 on the model, 0 on background). It then calls `applyStyleUniforms(mat, style, colorTarget.texture, normalTarget.texture, size)` and draws a fullscreen quad (`new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat)` seen by `new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)`) into the renderer's own canvas (render target null). The renderer is created with `{ alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true }` and `outputColorSpace = THREE.SRGBColorSpace`; the shader writes straight (not premultiplied) alpha and ends with `#include <colorspace_fragment>` to encode linear to sRGB.


Repo rules that apply: UI modules append their own container to the shared `#ui` element and never restyle `#ui`; mobile by default (every button at least 44 px, no hover-only UI).

## Goal
The bag panel in GnomeZ 3 shows item icons baked by the new sprite baker in a chosen look, with a "Look" button in the bag header that cycles the icon style, and pre-bakes every item icon at startup so opening the bag never stalls.

## Read first
- games/gnomez-3/src/ui/inventoryPanel.ts: the whole file (about 210 lines). `iconFor(item)` currently uses `prefabIconElement(info.prefab, info.name.charAt(0), 32)`.
- games/gnomez-3/src/game/inventory.ts lines 15-35: `ITEM_INFO: Record<ItemId, ItemInfo>`, each with `prefab: string` (several items share a prefab).

## Change
- games/gnomez-3/src/ui/inventoryPanel.ts (only this file):
  - Import `prefabSpriteElement, prewarmPrefabSprites, SPRITE_STYLE_NAMES, type SpriteStyleName` from '@lawn/prefabs' (drop the prefabIconElement import).
  - `const LOOKS: SpriteStyleName[] = ['toon', 'ink', 'pixel', 'plain'];` and a label map `{ toon: 'Toon', ink: 'Ink', pixel: 'Pixel', plain: 'Plain', mono: 'Mono' }`.
  - Initial look: URL param `icons` (`new URLSearchParams(location.search).get('icons')`) if it is in SPRITE_STYLE_NAMES; else localStorage `gz3.iconStyle` if valid (wrap localStorage in try/catch); else 'toon'.
  - `iconFor(item)` uses `prefabSpriteElement(info.prefab, info.name.charAt(0), 32, { style: look })`, keeps the `gz3-inv-icon` class and the existing try/catch fallback.
  - Header: add a button `.gz3-inv-look` between the title and Close, text `Look: Toon` (current label), aria-label `Icon look: Toon`, min-width/min-height 44px, same look as `.gz3-inv-close` (add a CSS rule). Click: next look in LOOKS (a look not in LOOKS, e.g. 'mono' from the URL, goes to LOOKS[0]), save to localStorage, update the label, prewarm the new look, `refresh()`.
  - In `.gz3-inv-icon img` CSS keep 32x32; add `#gz3-inv .gz3-inv-icon img.prefab-icon{image-rendering:auto}` is NOT needed (the baker sets pixelated itself) - do not add it.
  - Prewarm: right after building the panel, `cancelPrewarm = prewarmPrefabSprites(uniquePrefabIds, { size: 64, style: look })` where uniquePrefabIds = the distinct `prefab` values of `Object.values(ITEM_INFO)`. Size 64 matches what `prefabSpriteElement(..., 32)` asks for (2x). Re-prewarm on look change (cancel the previous one first) and cancel in `dispose()`.
  - URL param `bag=open`: if present, open the panel once at creation (`setOpen(true)`), so demos can screenshot it.
  - Keep `InventoryPanel` / `InventoryPanelOpts` interfaces and `createInventoryPanel` signature unchanged.

## Done when
- `npx tsc --noEmit -p games/gnomez-3` passes.
- `npm test -w games/gnomez-3 -- src/ui` passes if there are tests there (it is fine if none match; do not run the whole suite's long sims).
- Only inventoryPanel.ts changed.

## Out of scope
main3d.ts and every other gnomez-3 file, packages/prefabs (other workers own it). Do not run vite build or a dev server.
~~~~
