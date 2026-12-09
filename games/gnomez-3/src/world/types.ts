// Open World: shared types for the macro world, regions, cities, flora, fauna and interiors.
// Pure TypeScript, seed-driven, no DOM or WASM imports. Contract owned by the E0 foundation.
import type { PlacedSite, ShapePreset } from '../game/types';

export interface WorldSpec { seed: number; regions: number /*e.g. 16*/; regionSize: 2048; metersPerTile: 2; waterStyle: 0 | 1 | 2 | 3;
  /** GnomeZ 3 (E3): shape preset with the Fence and key sites. Absent = the plain Dead Grid world (no Fence, no sites). */
  shape?: ShapePreset }
export type SettlementKind = 'hamlet' | 'town' | 'city' | 'military' | 'industrial';
export interface SettlementNode { id: number; x: number; y: number; kind: SettlementKind; radius: number } // x,y,radius in WORLD tiles
export type RoadClass = 'highway' | 'arterial' | 'street' | 'lane';
export interface RoadEdge { a: number; b: number; cls: RoadClass; pts: Int32Array /* x0,y0,x1,y1... WORLD tiles */ }
export interface MacroWorld { spec: WorldSpec; nodes: SettlementNode[]; roads: RoadEdge[]; regionBiome: Uint8Array /* regions*regions, index ry*regions+rx */;
  /** E3: the placed key sites (empty when spec.shape is absent). Set by buildMacroWorld. */
  sites?: PlacedSite[] }
export type Zone = 'res' | 'com' | 'ind' | 'mil' | 'park' | 'farm';
export interface Lot { id: number; x: number; y: number; w: number; h: number; zone: Zone; door: 0 | 1 | 2 | 3 /*N E S W*/; seed: number;
  /** E3: null/absent = an ordinary lot. 'site:<SiteId>' = a key site's core; any other id = a Tall landmark (scenery, not enterable). */
  landmark?: string | null;
  /** World revamp: a BUILDING_ARCHETYPES id (src/world/archetypes.ts). Absent = archetypeForLot picks one from the zone. */
  arch?: string;
  /** World revamp: a DISTRICT_STYLES id: the look (wall, roof, trim colours) shared by a settlement or one of its rings. */
  style?: string }
export interface CityLayout { nodeId: number; streets: RoadEdge[]; lots: Lot[] } // CityLayout coordinates are WORLD tiles
export interface TreeInst { x: number; y: number; species: 0 | 1 | 2 | 3 }         // REGION-LOCAL tiles (0..2047)
export interface HerdHint { x: number; y: number; species: 0 | 1 | 2 /*Deer,Wolf,Boar*/; count: number } // REGION-LOCAL tiles
export interface RegionTiles {
  size: number;
  originX: number; // rx*2048 (world tiles)
  originY: number; // ry*2048 (world tiles)
  tile: Uint8Array; elevation: Uint8Array; water: Uint8Array; roadCond: Uint8Array; // each size*size, index y*size+x, region-local
  lots: Lot[]; // LOCAL x,y. A lot is listed by the chunk/region holding its TOP-LEFT tile; it may extend past the edge (x+w > size).
  trees: TreeInst[];
  herds: HerdHint[];
}
export type RoomKind = 'hall' | 'living' | 'kitchen' | 'bed' | 'bath' | 'store' | 'office' | 'workshop' | 'barracks';
export interface Room { id: number; kind: RoomKind; x: number; y: number; w: number; h: number } // in CELLS, plan-local

/** Interior cell kinds. A plain const object (not a const enum) so isolatedModules / esbuild stay happy. */
export const Cell = { Void: 0, Floor: 1, Wall: 2, Door: 3, Window: 4 } as const;
export type CellKind = (typeof Cell)[keyof typeof Cell];

export interface FloorPlan { lotId: number; w: number; h: number /* TILES */; cellsPerTile: 4; cells: Uint8Array /* (w*4)*(h*4), index cy*(w*4)+cx */; rooms: Room[];
  /** World revamp: the building's own rectangle in CELLS (plan-local). Cells outside it are Cell.Void (the yard). Absent = the whole lot. */
  body?: { x: number; y: number; w: number; h: number };
  /** World revamp: the BUILDING_ARCHETYPES id the plan was made for. */
  arch?: string;
  /** World revamp: storeys the building is tall (1 = ground floor only). Only the ground floor has a plan. */
  storeys?: number }
export interface OpenWorldState { world: MacroWorld; rx: number; ry: number; region: RegionTiles; window: { originX: number; originY: number } }
