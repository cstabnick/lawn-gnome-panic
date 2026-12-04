## Environment (common to every R2-FX01 issue)

- Worktree: `C:\Users\cpsai\cstabnick\lawn-gnome-panic\.claude\worktrees\agent-aecd812c39e84f27e`, branch `fix/R2-FX01`.
  Use absolute paths. Git Bash: if `node` is missing, `export PATH="/c/Program Files/nodejs:$PATH"`. `npm install` is done.
- Game: `games/gnome-theft-auto` (three.js 0.187, TypeScript). Paths below are under `games/gnome-theft-auto/src/`
  unless they start with `docs/` or `tools/`.
- Three other workers edit other files of this game at the same time (the north, east, coast and west paint rules).
  Edit only the files your issue lists. Never commit, never push, never use `git stash`.
- LF line endings in new files; keep a file's existing endings. Lines up to ~140 chars, comments in plain English
  explaining why.
- The machine is loaded. Run only your own test files (`npx vitest run <files>` from `games/gnome-theft-auto`); if a
  test that builds the whole world times out, rerun it alone. Check the command's exit status. Do not run the full
  `npm test` or `vite build` (the lead does).
- Type-check: `npx tsc --noEmit -p games/gnome-theft-auto` (from the worktree root). Other workers' files may be
  mid-edit; if an error is in a file you do not own, ignore it and say so.
- Screenshots: a dev server is already running at `http://localhost:5541/` (do not start another). Shoot with
  `node tools/gta-shots.mjs http://localhost:5541/ docs/roadmaps/gta-batch-3/review/shots/R2-FX01/<your-issue-id>/ <name>:<x>,<z>,<yaw> [...] --wait 8`
  (yaw = three.js rotation.y; the player faces (sin yaw, cos yaw): 0 = south (+z), PI = north, PI/2 = east,
  -PI/2 = west). Add `--size 390x844` for a phone shot. Look at every image with the Read tool. A page error from a
  file you do not own is another worker mid-edit: wait a minute and shoot again. The ground paint is built at page
  load, so every shot reflects the files on disk.
- Rules: free / self-generated assets only; new objects reuse `@lawn/prefabs` (`getPrefab(id)`); anything flat on the
  ground needs a draw layer (`flatLayer(material, LAYER.<x>)` from `@lawn/depth`). No new colliders or walkable
  surfaces (another epic owns collision). Do not touch `assembly/kernel.ts`, `terrainPaint.ts`, `terrainMesh.ts`,
  `textures.ts`, `paintRules/types.ts`, `paintRules/index.ts` (the lead owns them).

## How the ground is painted now (the foundation you build on; already in the code)

The terrain is a 2 m grid of paint cells (`(GRID_N - 1)^2`, GRID_N - 1 = 1800 cells per side, world x and z from
-1800 to 1800). Before this epic every cell drew one texture with a hard 2 m edge. Now:

1. The Wasm kernel (or its JS mirror) computes the raw paint per cell from each region's `paint()` in
   `src/landforms/<region>.ts` (trail dirt, steep rock, region paint, river mud). Do NOT change a region's `paint()`
   or the kernel: the kernel parity test compares them.
2. Then the **JS paint rules** in `src/paintRules/` run, in order east, north, coast, west. Each is
   `(grids: PaintGrids) => void` and may repaint `base` cells and lay an **overlay**: a second paint kind blended over
   the base by a weight 0..255.
3. Then a border feather wobbles borders by up to a cell.
4. The ground shader (`textures.ts` `groundBlendMaterial`) draws each pixel by looking the grid up at a noise-warped
   position (about +-1.6 m, feature size 7 m, plus +-0.5 m at 1.9 m), blending the four nearest cells' textures with
   clumpy per-kind noise, then mixing the overlay texture in by its (bilinear, grainy) weight. So a single cell
   boundary is already soft; what is still **your** job is the *shape* of a border at 5-50 m scale (no straight lines,
   no rectangles, no regular saw-tooth) and transitions wider than 2 m, which you make with noisy thresholds and
   overlay weights.
5. Discrete consumers (driving surface `paintAt`, the minimap) take the overlay where its weight >= 128
   (`OVERLAY_SOLID`), else the base.

Paint kinds (`PAINT_KINDS` in `landforms/types.ts`, code = index + 1): 1 rock, 2 dirt, 3 gravel, 4 mud, 5 ice, 6 snow,
7 sand, 8 grass, 9 farm, 10 forest, 11 moss, 12 meadow, 13 straw. Ground looks: grass = bright mown lawn green;
meadow = yellow-green with white and yellow flower dots; straw = long dry unmown grass with olive patches; farm =
green with dark furrow **stripes** (this is the "mow stripes" look); forest = dark green with leaf litter; moss =
dark teal-green peat; mud = dark brown; dirt = mid brown; gravel = grey pebbles; sand; snow; ice; rock.

The contract, verbatim from `src/paintRules/types.ts` (import from `./types`):

```ts
export const GROUND_BLEND = {
  warp: 3.2, warpScale: 7, fineWarp: 1.1, fineScale: 1.9, jitter: 0.45, detailScale: 1.3, sharp: 0.28, overlayGrain: 0.55,
} as const;
export const OVERLAY_SOLID = 128;
export interface PaintGrids {
  C: number;                // cells per side (1800)
  base: Uint8Array;         // 0 = unpainted (region's own ground), else PAINT_KINDS index + 1. Writable.
  overlay: Uint8Array;      // overlay paint code, 0 = none. Writable.
  weight: Uint8Array;       // overlay weight 0..255. Writable.
  trail: Uint8Array;        // 1 on trail cells: leave them alone. Read only.
  raw: Uint8Array;          // the kernel's raw grid. Read only.
  heights: Float32Array;    // GRID_N^2 vertex heights, index j * GRID_N + i. Read only.
}
export type PaintRule = (grids: PaintGrids) => void;
export function paintCode(kind: PaintKind): number;                 // PAINT_KINDS index + 1
export function cellCentre(i: number): number;                     // world x (or z) of cell column i (row j)
export function forCellsIn(box: { minX; maxX; minZ; maxZ }, fn: (i, j, idx, x, z) => void): void;
export function cellSlope(heights: Float32Array, i: number, j: number): number;   // rise over run
export function cellHeight(heights: Float32Array, i: number, j: number): number;
export function setOverlay(grids: PaintGrids, idx: number, kind: PaintKind, w: number): void; // w 0..1
```

Grid index of world (x, z): `i = Math.floor((x + 1800) / 2)`, `j = Math.floor((z + 1800) / 2)`, `idx = j * C + i`.
Noise helpers in `landforms/noise.ts`: `valueNoise(x, z, seed)` in [-1, 1] (one feature per unit: pass `x / 40`),
`fbm(x, z, seed, octaves)`, `smoothstep(a, b, x)`, `distToPolyline(x, z, points)`. Region of a point:
`regionAt(x, z)` from `../levels` (ids like 'north-highlands', 'south-shore', 'west-estates', 'cloverfield-farms').
Keep a rule fast: only loop over its own bounding boxes (the whole grid is 3.2 M cells).

To read the finished grids in a test: `setTerrainOptions({ amplitude: 1, testHill: false, landforms: true })` from
`../terrain` in `beforeAll` (and `resetTerrainOptions()` in `afterAll`), then `paintAt(x, z)` (discrete kind or null),
`paintShadeBytes()` (`{ base, overlay, weight }`) and `paintRuledBytes()` from `../terrainPaint`. See
`src/terrainPaint.test.ts` for the pattern.
