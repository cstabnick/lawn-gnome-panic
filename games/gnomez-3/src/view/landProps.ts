// Land-use props (world revamp 2): golf flagsticks, tee markers and bunker rakes; allotment beds, cold frames and
// water butts; benches and noticeboards on commons; walls and scarecrows in pasture and farmland. Streamed in 32-tile
// cells near the player as static prefab batches. The placement rules are a pure function of the world and the
// window's kernel tiles (landPropsForCell), so a cell rebuilt later is identical.
import * as THREE from 'three';
import { buildStaticPrefabs, disposeStaticBatch, type StaticPrefabPlacement } from '@lawn/prefabs';
import type { KernelViews } from '../sim/kernelStream';
import type { MacroWorld } from '../world/types';
import type { Vec3 } from '../game/types';
import { T } from '../world/tiles';
import { areaAt, type AreaInfo } from '../world/areas';
import {
  FIELD_TILES, PLOT_TILES, fieldAt, golfCourse, golfPartAt, placeAt, placeOfArea, type LandUse, type PlaceInfo,
} from '../world/landuse';
import { stableUnit } from '../world/stablePick';
import { CELL_TILES, WINDOW_TILES, unit } from './natureScatter';

/** Cells are built within this distance (metres) of the centre, and dropped beyond DROP_M. */
const BUILD_M = 160;
const DROP_M = 200;
/** Cell builds per update() call at most. */
const BUILDS_PER_UPDATE = 2;
/** Tile kinds a ground prop may stand on: never road, water, swamp, beach or buildings. */
const GROUND: ReadonlySet<number> = new Set<number>([T.GRASS, T.PARK, T.HILL, T.FARM]);
const GRASSY: ReadonlySet<number> = new Set<number>([T.GRASS, T.PARK]);
const PARK_ONLY: ReadonlySet<number> = new Set<number>([T.PARK]);
/** Chance per park tile of a bench on a common. */
const BENCH_CHANCE = 1 / 300;
/** Golf: a yardage post every this many tiles along a fairway from the tee. */
const YARDAGE_TILES = 40;
/** Radius (tiles) searched round an area's seed point for an anchor tile (noticeboard, bandstand). */
const ANCHOR_R = 40;
/** A dry-stone wall is a 4 m section: two tiles. */
const WALL_STEP_TILES = 2;

const ALLOT_BEDS = ['allotment-bed', 'cold-frame', 'water-butt'] as const;

/** Working state of one cell build. */
interface Ctx {
  world: MacroWorld;
  seed: number;
  /** Cell bounds, WORLD tiles (half-open). */
  x0: number;
  y0: number;
  /** Window origin, WORLD tiles. */
  ox: number;
  oy: number;
  tile: Uint8Array;
  out: StaticPrefabPlacement[];
}

function inCell(c: Ctx, wx: number, wy: number): boolean {
  return wx >= c.x0 && wx < c.x0 + CELL_TILES && wy >= c.y0 && wy < c.y0 + CELL_TILES;
}

/** Kernel tile kind at a WORLD tile, or -1 outside the window. */
function kindAt(c: Ctx, wx: number, wy: number): number {
  const lx = wx - c.ox;
  const ly = wy - c.oy;
  if (lx < 0 || ly < 0 || lx >= WINDOW_TILES || ly >= WINDOW_TILES) return -1;
  return c.tile[ly * WINDOW_TILES + lx];
}

/** True when the tile is a ground kind and its land use is `use`. */
function groundAt(c: Ctx, wx: number, wy: number, use: LandUse): boolean {
  return GROUND.has(kindAt(c, wx, wy)) && placeAt(c.world, wx, wy).use === use;
}

/** Scene metres of a WORLD tile centre (window-local tile * 2, plus 1 for the centre). */
function sceneX(c: Ctx, wx: number): number {
  return (wx - c.ox) * 2 + 1;
}

function sceneZ(c: Ctx, wy: number): number {
  return (wy - c.oy) * 2 + 1;
}

/** Adds a placement at a tile's centre, offset by dxM/dzM metres. */
function put(c: Ctx, id: string, wx: number, wy: number, dxM: number, dzM: number, yaw: number): void {
  c.out.push({ id, x: sceneX(c, wx) + dxM, y: 0, z: sceneZ(c, wy) + dzM, yaw });
}

/** Nearest tile (ring search, WORLD tiles) of the given kinds and land use within `radius` of (sx, sy). */
function nearestTile(
  c: Ctx, kinds: ReadonlySet<number>, use: LandUse, sx: number, sy: number, radius: number,
): { x: number; y: number } | null {
  const ok = (wx: number, wy: number): boolean => kinds.has(kindAt(c, wx, wy)) && placeAt(c.world, wx, wy).use === use;
  if (ok(sx, sy)) return { x: sx, y: sy };
  for (let r = 1; r <= radius; r++) {
    for (let d = -r; d <= r; d++) {
      if (ok(sx + d, sy - r)) return { x: sx + d, y: sy - r };
      if (ok(sx + d, sy + r)) return { x: sx + d, y: sy + r };
    }
    for (let d = -r + 1; d <= r - 1; d++) {
      if (ok(sx - r, sy + d)) return { x: sx - r, y: sy + d };
      if (ok(sx + r, sy + d)) return { x: sx + r, y: sy + d };
    }
  }
  return null;
}

/** The field (of `size`-tile grid) whose min-x and min-y corner is this tile, or null. */
function fieldCorner(seed: number, wx: number, wy: number, size: number): ReturnType<typeof fieldAt> | null {
  const f = fieldAt(seed, wx, wy, size);
  if (fieldAt(seed, wx - 1, wy, size).id === f.id || fieldAt(seed, wx, wy - 1, size).id === f.id) return null;
  return f;
}

/** Pasture and farmland: walls on hedge and boundary edges, gates where an edge meets a track, scarecrows and hay. */
function fieldProps(c: Ctx, wx: number, wy: number, use: 'pasture' | 'farmland'): void {
  const f = fieldAt(c.seed, wx, wy, FIELD_TILES);
  const horizontal = fieldAt(c.seed, wx, wy - 1, FIELD_TILES).id !== f.id;
  const vertical = fieldAt(c.seed, wx - 1, wy, FIELD_TILES).id !== f.id;
  const boundary = use === 'pasture' ? f.edge === 1 || f.edge === 3 : f.edge === 1;
  if (boundary && (horizontal || vertical)) {
    const track = [[wx + 1, wy], [wx - 1, wy], [wx, wy + 1], [wx, wy - 1]].some(
      ([x, y]) => fieldAt(c.seed, x, y, FIELD_TILES).edge === 2,
    );
    if (track) {
      // A gate where the edge meets a farm track.
      if (horizontal) put(c, 'field-gate', wx, wy, 0, -1, 0);
      else put(c, 'field-gate', wx, wy, -1, 0, Math.PI / 2);
    } else if (use === 'pasture') {
      // Dry-stone walls, stepped along the edge by the wall's length.
      if (horizontal && wx % WALL_STEP_TILES === 0) put(c, 'dry-stone-wall', wx, wy, 1, -1, 0);
      else if (vertical && wy % WALL_STEP_TILES === 0) put(c, 'dry-stone-wall', wx, wy, -1, 1, Math.PI / 2);
    }
  }
  const corner = fieldCorner(c.seed, wx, wy, FIELD_TILES);
  if (!corner) return;
  if (use === 'pasture') {
    if (stableUnit(c.seed, corner.id, 'scare') < 1 / 3 && groundAt(c, wx + 4, wy + 4, 'pasture')) {
      const id = stableUnit(c.seed, corner.id, 'scare2') < 0.5 ? 'scarecrow' : 'croft-scarecrow';
      put(c, id, wx + 4, wy + 4, 0, 0, unit(wx, wy, 12) * Math.PI * 2);
    }
  } else {
    if (stableUnit(c.seed, corner.id, 'scare') < 1 / 4 && groundAt(c, wx + 4, wy + 4, 'farmland')) {
      put(c, 'croft-scarecrow', wx + 4, wy + 4, 0, 0, unit(wx, wy, 12) * Math.PI * 2);
    }
    if (corner.crop === 'hay' && groundAt(c, wx, wy, 'farmland')) {
      // One stack of three bales at the hay field's corner.
      put(c, 'hay-bale', wx, wy, 0, 0, 0);
      put(c, 'hay-bale', wx, wy, 1.6, 0, 0);
      put(c, 'hay-bale', wx, wy, 0.8, 1.6, 0);
    }
  }
}

/** Allotments: a bed, cold frame or water butt at each plot's corner; a potting shed for about one plot in six. */
function plotProps(c: Ctx, wx: number, wy: number): void {
  const plot = fieldCorner(c.seed, wx, wy, PLOT_TILES);
  if (!plot || !groundAt(c, wx, wy, 'allotments')) return;
  const bed = ALLOT_BEDS[Math.floor(stableUnit(c.seed, plot.id, 'bed') * ALLOT_BEDS.length) % ALLOT_BEDS.length];
  put(c, bed, wx, wy, 0, 0, unit(wx, wy, 13) * Math.PI * 2);
  if (stableUnit(c.seed, plot.id, 'shed') < 1 / 6 && groundAt(c, wx + 3, wy + 3, 'allotments')) {
    put(c, 'potting-shed', wx + 3, wy + 3, 0, 0, 0);
  }
}

/** Golf: flagsticks, tee markers and tee signs, bunker rakes, first-tee kit and yardage posts. */
function golfProps(c: Ctx, area: AreaInfo): void {
  const course = golfCourse(c.seed, area);
  course.holes.forEach((h, k) => {
    const { tee: t, green: g } = h;
    const dx = g.x - t.x;
    const dy = g.y - t.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uz = dy / len;
    const px = -uz;
    const pz = ux;
    const yaw = Math.atan2(ux, uz);
    if (inCell(c, g.x, g.y) && golfPartAt(course, g.x, g.y) === 'green' && groundAt(c, g.x, g.y, 'golf')) {
      put(c, 'golf-flagstick', g.x, g.y, 0, 0, 0);
    }
    if (inCell(c, t.x, t.y) && groundAt(c, t.x, t.y, 'golf')) {
      put(c, 'tee-marker', t.x, t.y, px, pz, yaw);
      put(c, 'tee-marker', t.x, t.y, -px, -pz, yaw);
      put(c, 'tee-sign', t.x, t.y, -ux * 2, -uz * 2, yaw);
      if (k === 0) {
        put(c, 'ball-washer', t.x, t.y, -ux * 4 + px * 3, -uz * 4 + pz * 3, yaw);
        put(c, 'park-bench', t.x, t.y, -ux * 4 - px * 3, -uz * 4 - pz * 3, yaw);
        put(c, 'park-bench', t.x, t.y, -ux * 6 + px * 6, -uz * 6 + pz * 6, yaw);
      }
    }
    for (const b of h.bunkers) {
      if (inCell(c, b.x, b.y) && golfPartAt(course, b.x, b.y) === 'bunker' && groundAt(c, b.x, b.y, 'golf')) {
        put(c, 'bunker-rake', b.x, b.y, px * 2.5, pz * 2.5, yaw);
      }
    }
    for (let d = YARDAGE_TILES; d < len; d += YARDAGE_TILES) {
      const px2 = Math.round(t.x + ux * d);
      const py2 = Math.round(t.y + uz * d);
      if (inCell(c, px2, py2) && golfPartAt(course, px2, py2) === 'fairway' && groundAt(c, px2, py2, 'golf')) {
        put(c, 'yardage-post', px2, py2, 0, 0, yaw);
      }
    }
  });
}

/** Commons: a noticeboard by the nearest park tile to the area's seed, and a bandstand or duck house on the nearest green. */
function commonProps(c: Ctx, area: AreaInfo): void {
  const park = nearestTile(c, PARK_ONLY, 'common', area.cx, area.cy, ANCHOR_R);
  if (park && inCell(c, park.x, park.y)) put(c, 'park-noticeboard', park.x, park.y, 2, 0, 0);
  const green = nearestTile(c, GRASSY, 'common', area.cx, area.cy, ANCHOR_R);
  if (green && inCell(c, green.x, green.y)) {
    const id = stableUnit(c.seed, area.id, 'band') < 0.5 ? 'bandstand' : 'duck-house';
    put(c, id, green.x, green.y, -3, 0, 0);
  }
}

/** Golf and common areas whose anchors can fall in the cell (their seed points lie within reach of it). */
function candidateAreas(c: Ctx): PlaceInfo[] {
  const seen = new Map<number, PlaceInfo | null>();
  const probe = (wx: number, wy: number): void => {
    const a = areaAt(c.seed, wx, wy);
    if (seen.has(a.id)) return;
    const p = placeOfArea(c.world, a);
    seen.set(a.id, p.use === 'golf' || p.use === 'common' ? p : null);
  };
  for (let y = c.y0 - 160; y <= c.y0 + CELL_TILES + 160; y += 40) {
    for (let x = c.x0 - 160; x <= c.x0 + CELL_TILES + 160; x += 40) probe(x, y);
  }
  probe(c.x0 + CELL_TILES / 2, c.y0 + CELL_TILES / 2);
  const out: PlaceInfo[] = [];
  for (const p of seen.values()) if (p) out.push(p);
  return out;
}

/**
 * The land props of one 32-tile cell (cellX, cellY are the world-aligned cell index). Placements have y = 0; the caller
 * sets the height. Pure in (world, cell, window origin, kernel tile plane). Only ground tiles (grass, park, hill, farm)
 * take a prop, and only where placeAt gives the matching land use.
 */
export function landPropsForCell(
  world: MacroWorld,
  cellX: number,
  cellY: number,
  originX: number,
  originY: number,
  tile: Uint8Array,
): StaticPrefabPlacement[] {
  const c: Ctx = {
    world, seed: world.spec.seed, x0: cellX * CELL_TILES, y0: cellY * CELL_TILES, ox: originX, oy: originY, tile, out: [],
  };
  for (let k = 0; k < CELL_TILES; k++) {
    for (let j = 0; j < CELL_TILES; j++) {
      const wx = c.x0 + j;
      const wy = c.y0 + k;
      if (!GROUND.has(kindAt(c, wx, wy))) continue;
      const use = placeAt(world, wx, wy).use;
      if (use === 'pasture' || use === 'farmland') fieldProps(c, wx, wy, use);
      else if (use === 'allotments') plotProps(c, wx, wy);
      else if (use === 'common' && PARK_ONLY.has(kindAt(c, wx, wy)) && unit(wx, wy, 11) < BENCH_CHANCE) {
        put(c, 'park-bench', wx, wy, 0, 0, unit(wx, wy, 14) * Math.PI * 2);
      }
    }
  }
  for (const area of candidateAreas(c)) {
    if (area.use === 'golf') golfProps(c, area);
    else if (area.use === 'common') commonProps(c, area);
  }
  return c.out;
}

export function createLandProps(scene: THREE.Scene, world: MacroWorld, heightAt: (x: number, z: number) => number): {
  /** Same arguments as nature.update: scene-local centre, kernel views, window origin in WORLD tiles. */
  update(center: Vec3, views: KernelViews, originX: number, originY: number): void;
  dispose(): void;
} {
  const root = new THREE.Group();
  root.name = 'land-props';
  scene.add(root);
  /** Built cells by key; `group` is null for a cell with no props (or skipped as wild). */
  const cells = new Map<string, { group: THREE.Group | null }>();
  let lastOx = Number.NaN;
  let lastOy = Number.NaN;

  function dropCell(key: string): void {
    const cell = cells.get(key);
    if (!cell) return;
    if (cell.group) {
      root.remove(cell.group);
      disposeStaticBatch(cell.group);
    }
    cells.delete(key);
  }

  function buildCell(cx: number, cy: number, views: KernelViews, originX: number, originY: number): THREE.Group | null {
    const x0 = cx * CELL_TILES;
    const y0 = cy * CELL_TILES;
    const samples: [number, number][] = [
      [x0, y0], [x0 + CELL_TILES - 1, y0], [x0, y0 + CELL_TILES - 1],
      [x0 + CELL_TILES - 1, y0 + CELL_TILES - 1], [x0 + CELL_TILES / 2, y0 + CELL_TILES / 2],
    ];
    if (samples.every(([x, y]) => {
      const use = placeAt(world, x, y).use;
      return use === 'wild' || use === 'suburb';
    })) return null;
    const placements = landPropsForCell(world, cx, cy, originX, originY, views.tile);
    if (placements.length === 0) return null;
    for (const p of placements) p.y = heightAt(p.x, p.z);
    const group = buildStaticPrefabs(placements, { name: `land-props:${cx},${cy}` });
    root.add(group);
    return group;
  }

  return {
    update(center, views, originX, originY) {
      if (originX !== lastOx || originY !== lastOy) {
        for (const key of [...cells.keys()]) dropCell(key);
        lastOx = originX;
        lastOy = originY;
      }
      // Camera in WORLD tiles (scene metres / 2 plus origin).
      const camTx = originX + center.x / 2;
      const camTy = originY + center.z / 2;
      const reachT = DROP_M / 2 + CELL_TILES;
      const cx0 = Math.floor((camTx - reachT) / CELL_TILES);
      const cx1 = Math.floor((camTx + reachT) / CELL_TILES);
      const cy0 = Math.floor((camTy - reachT) / CELL_TILES);
      const cy1 = Math.floor((camTy + reachT) / CELL_TILES);

      const keep = new Set<string>();
      const wanted: { key: string; cx: number; cy: number; dist: number }[] = [];
      for (let cy = cy0; cy <= cy1; cy++) {
        for (let cx = cx0; cx <= cx1; cx++) {
          const dx = (cx * CELL_TILES + CELL_TILES / 2 - camTx) * 2;
          const dz = (cy * CELL_TILES + CELL_TILES / 2 - camTy) * 2;
          const dist = Math.hypot(dx, dz);
          const key = `${cx},${cy}`;
          if (dist <= DROP_M) keep.add(key);
          if (dist <= BUILD_M) wanted.push({ key, cx, cy, dist });
        }
      }
      for (const key of [...cells.keys()]) if (!keep.has(key)) dropCell(key);

      wanted.sort((a, b) => a.dist - b.dist);
      let budget = BUILDS_PER_UPDATE;
      for (const w of wanted) {
        if (cells.has(w.key)) continue;
        if (budget <= 0) break;
        budget--;
        cells.set(w.key, { group: buildCell(w.cx, w.cy, views, originX, originY) });
      }
    },
    dispose() {
      for (const key of [...cells.keys()]) dropCell(key);
      scene.remove(root);
      lastOx = Number.NaN;
      lastOy = Number.NaN;
    },
  };
}
