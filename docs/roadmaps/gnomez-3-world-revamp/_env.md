## Environment
- Repo root: `C:\Users\cpsai\orca\workspaces\lawn-gnome-panic\blobfish` (a git worktree; work only here). In Git Bash, if `node` is missing: `export PATH="/c/Program Files/nodejs:$PATH"`. Dependencies are installed.
- Game: `games/gnomez-3` (three.js + TypeScript + Vite + vitest). **Five other workers are editing other files of this game at the same time.** Touch only the files under "Change". Do not commit. Do not run `npm run build` (it writes `dist/`) and do not start a dev server.
- Type check: `export PATH="/c/Program Files/nodejs:$PATH"; npx tsc --noEmit -p games/gnomez-3` (other workers' files may be mid-edit; if an error is in a file you do not own, ignore it and say so in your report). Tests: `cd games/gnomez-3 && npx vitest run <paths>`.
- Units: one world tile is 2 m. In the 3D view a lot's `x, y, w, h` are window-local tiles and scene metres are tile * 2 (x -> scene x, y -> scene z). A floor plan has 4 cells per tile; a cell is 0.5 m (`CELL_M`); `plan.cells` index is `cy * (plan.w * 4) + cx`; cell kinds `Cell = { Void: 0, Floor: 1, Wall: 2, Door: 3, Window: 4 }` from `src/world/types.ts`.
- Determinism: world code never uses `Math.random` or `Date.now`. Choose from lists with `stablePick` / `stableRank` (below) so that adding entries to a list later moves few existing picks.

## Foundation already in the repo (do not change these files unless your issue says so)
`games/gnomez-3/src/world/stablePick.ts`:
```ts
export interface Weighted { readonly id: string; readonly weight?: number }
export function stableHash(s: string): number;                       // FNV-1a
export function stableUnit(seed: number, key: number, id: string): number; // (0,1]
export function stablePick<T extends Weighted>(seed: number, key: number, cands: readonly T[]): T | undefined; // best weighted rendezvous score
export function stableRank<T extends Weighted>(seed: number, key: number, cands: readonly T[]): T[];       // all with weight > 0, best first
```
`games/gnomez-3/src/world/archetypes.ts` (read it: data for 16 building archetypes and 8 district styles):
```ts
export type RoofKind = 'flat' | 'gable' | 'hip' | 'shed' | 'none';
export type WildSetting = 'roadside' | 'field' | 'forest' | 'hill';
export type Feature = 'chimney' | 'porch' | 'awning' | 'parapet' | 'bigdoor' | 'glass' | 'ruined' | 'open' | 'fence' | 'garden';
export interface BuildingArchetype { id; name; zones: Zone[]; wild: WildSetting[]; weight; fill: [lo, hi] /* building side / lot side */;
  minTiles; maxTiles /* building side in tiles */; storeys: [lo, hi]; storeyH /* m */; roofs: RoofKind[]; rooms: RoomKind[][]; features: Feature[]; furnish /* 0..1 */ }
export interface DistrictStyle { id; name; kinds: (SettlementKind | 'wild')[]; weight; walls: number[]; roofs: number[]; trim: number; roofBias?: RoofKind }
export const BUILDING_ARCHETYPES: readonly BuildingArchetype[];
export const DISTRICT_STYLES: readonly DistrictStyle[];
export function archetypeById(id: string | undefined): BuildingArchetype | undefined;
export function styleById(id: string | undefined): DistrictStyle | undefined;
export function districtStyleFor(seed: number, nodeId: number, kind: SettlementKind | 'wild', ring = 0): string;
export function archetypeFits(a: BuildingArchetype, lot: { w: number; h: number }): boolean;
export function archetypeForLot(lot: Lot, wild?: WildSetting): BuildingArchetype; // lot.arch if known, else stable pick by zone (or wild setting) that fits
export function roofFor(lot: Lot, a: BuildingArchetype, style: DistrictStyle | undefined): RoofKind;
export function storeysFor(lot: Lot, a: BuildingArchetype): number;
export function coloursFor(lot: Lot, style: DistrictStyle | undefined): { wall: number; roof: number; trim: number };
```
New fields in `games/gnomez-3/src/world/types.ts`:
```ts
interface Lot { ...; arch?: string /* BUILDING_ARCHETYPES id */; style?: string /* DISTRICT_STYLES id */ }
interface FloorPlan { ...; body?: { x: number; y: number; w: number; h: number } /* building rect in CELLS; outside = Cell.Void yard; absent = whole lot */;
  arch?: string; storeys?: number }
```
