## Foundation, round 2 (already in the repo; do not change these files unless your issue says so)
`games/gnomez-3/src/world/names.ts`:
```ts
export function settlementName(seed: number, nodeId: number, kind: SettlementKind): string; // "Kettleford", "Great Thimblebury", "Cobble Garrison", "Crock Works"
export function nodeName(w: MacroWorld, nodeId: number): string;
```
`games/gnomez-3/src/world/areas.ts` (round 1): `areaAt(seed, wx, wy): AreaInfo { id, kind /* nature kind */, name, cx, cy }`, `nearestSettlement(w, wx, wy): { nodeId, kind, distM, bearing } | null`.
`games/gnomez-3/src/world/landuse.ts` (read it):
```ts
export type LandUse = 'wild' | 'farmland' | 'pasture' | 'golf' | 'suburb' | 'allotments' | 'common';
export interface PlaceInfo extends AreaInfo { use: LandUse; nodeId: number /* settlement it belongs to, or -1 */ } // name is use-aware: "Ladle Fields", "Peg Links"
export function placeAt(w: MacroWorld, wx: number, wy: number): PlaceInfo;     // area + land use of a WORLD tile (cached per area)
export function placeOfArea(w: MacroWorld, a: AreaInfo): PlaceInfo;
export type Crop = 'wheat' | 'barley' | 'cabbage' | 'pumpkin' | 'carrot' | 'radish' | 'sunflower' | 'fallow' | 'hay';
export type FieldEdge = 0 | 1 | 2 | 3; // 0 inside, 1 hedgerow, 2 farm track, 3 boundary without hedge
export interface FieldCell { id: number; crop: Crop; edge: FieldEdge; rowsAlongX: boolean }
export const FIELD_TILES = 44; export const PLOT_TILES = 10;
export function fieldAt(seed: number, wx: number, wy: number, size = FIELD_TILES): FieldCell; // farmland fields; PLOT_TILES for allotments
export type GolfPart = 'rough' | 'fairway' | 'green' | 'tee' | 'bunker' | 'pond';
export interface GolfHole { tee: {x,y}; green: {x,y}; bunkers: {x,y}[] }   // WORLD tiles
export interface GolfCourse { holes: GolfHole[]; pond: { x, y, r } }
export function golfCourse(seed: number, a: AreaInfo): GolfCourse;           // 6 holes round the area's seed point
export function golfPartAt(c: GolfCourse, wx: number, wy: number): GolfPart;
```
Stubs and hooks already wired: `src/world/landStamp.ts` `stampLandUse(w, out)` (called by `materializeChunk` after homesteads, before `placeTrees`), `src/world/sprawl.ts` `suburbsForChunk(w, cx, cy)` (painted by `materializeChunk` before homesteads), `src/view/landProps.ts` `createLandProps(scene, world, heightAt)` (created and updated in `src/play/main3d.ts`), `createNature(scene, heightAt, seed, world?)` and `createTerrain(scene, world?)` take the macro world as an optional extra parameter (passed by main3d).

Tile ids (`src/world/tiles.ts`, mirrored by the kernel): `T = { WATER: 0, BEACH: 1, SWAMP: 2, GRASS: 3, FOREST: 4, HILL: 5, MOUNTAIN: 6, ROAD: 7, TOWN: 8, CITY: 9, MILITARY: 10, FARM: 11, INDUSTRIAL: 12, WALL: 13, TREE: 14, BUILDING: 15, STREET: 16, PARK: 17, BRIDGE: 18, FENCE: 19 }`. In the kernel FARM tiles grow food, TREE, WATER, WALL and FENCE tiles block walkers, PARK is grass-like.
