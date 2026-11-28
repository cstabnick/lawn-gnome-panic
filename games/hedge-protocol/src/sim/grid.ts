// Grid helpers shared by the whole simulation. Pure functions over World / StageDef.
import { TILE } from '../config';
import type { Cell, Pickup, StageDef, Theme, Vec2, World } from '../types';

export const FLOOR_FOR_THEME: Record<Theme, string> = {
  drain: '.', patio: ',', shed: '_', greenhouse: '_', pit: '.',
};

/** Cells anyone can walk on: the floors, tall grass and pot hide spots. */
const FLOORS = new Set(['.', ',', '_', 'g', 'u']);
const SIGHT_BLOCKERS = new Set(['#', 'h', 'c', 'p', 'D']);
const MOVE_BLOCKERS = new Set(['#', 'h', 'c', 'p', 'D', '~', 'b']);

/** Centre of a cell in world units. */
export function cellCenter(cell: Cell): Vec2 {
  return { x: (cell[0] + 0.5) * TILE, z: (cell[1] + 0.5) * TILE };
}

/** The cell containing a world point. */
export function cellAt(x: number, z: number): Cell {
  return [Math.floor(x / TILE), Math.floor(z / TILE)];
}

/** Tile character at a cell; outside the grid counts as wall. */
export function tileAt(world: Pick<World, 'tiles' | 'cols' | 'rows'>, col: number, row: number): string {
  if (col < 0 || row < 0 || col >= world.cols || row >= world.rows) return '#';
  return world.tiles[row][col];
}

export function isFloor(ch: string): boolean { return FLOORS.has(ch); }
export function blocksSight(ch: string): boolean { return SIGHT_BLOCKERS.has(ch); }
export function blocksMove(ch: string): boolean { return MOVE_BLOCKERS.has(ch); }

/** True if nothing that blocks sight lies on the segment between the two points (sampled every 0.2 units). */
export function lineOfSight(world: World, ax: number, az: number, bx: number, bz: number): boolean {
  const dx = bx - ax, dz = bz - az;
  const len = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(len / 0.2));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const [c, r] = cellAt(ax + dx * t, az + dz * t);
    if (blocksSight(tileAt(world, c, r))) return false;
  }
  return true;
}

/** True if a circle of the given radius at (x, z) overlaps no blocking cell. */
export function circleFree(world: World, x: number, z: number, radius: number): boolean {
  const c0 = Math.floor((x - radius) / TILE), c1 = Math.floor((x + radius) / TILE);
  const r0 = Math.floor((z - radius) / TILE), r1 = Math.floor((z + radius) / TILE);
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      if (!blocksMove(tileAt(world, c, r))) continue;
      // Closest point of the cell box to the circle centre.
      const nx = Math.max(c * TILE, Math.min(x, (c + 1) * TILE));
      const nz = Math.max(r * TILE, Math.min(z, (r + 1) * TILE));
      if ((nx - x) ** 2 + (nz - z) ** 2 < radius * radius) return false;
    }
  }
  return true;
}

/** Moves a circle by (dx, dz), sliding along walls (x then z). Returns the new position. */
export function moveCircle(world: World, x: number, z: number, dx: number, dz: number, radius: number): Vec2 {
  let nx = x, nz = z;
  if (circleFree(world, x + dx, z, radius)) nx = x + dx;
  if (circleFree(world, nx, z + dz, radius)) nz = z + dz;
  return { x: nx, z: nz };
}

/** Smallest signed difference between two angles, in (-PI, PI]. */
export function angleDiff(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

/** Yaw that faces from (ax, az) towards (bx, bz); 0 faces +z. */
export function yawTo(ax: number, az: number, bx: number, bz: number): number {
  return Math.atan2(bx - ax, bz - az);
}

export interface ParsedGrid {
  cols: number;
  rows: number;
  tiles: string[][];
  start: Vec2;
  exit: Vec2;
  pickups: Pickup[];
}

/** Reads a stage grid: markers ('@', 'X', 'K', 'P', 'G') become the theme's floor and are returned as positions. */
export function parseGrid(stage: StageDef): ParsedGrid {
  const floor = FLOOR_FOR_THEME[stage.theme];
  const rows = stage.grid.length;
  const cols = Math.max(...stage.grid.map((r) => r.length));
  let start: Vec2 = { x: 1.5, z: 1.5 };
  let exit: Vec2 = { x: cols - 1.5, z: 1.5 };
  const pickups: Pickup[] = [];
  const tiles: string[][] = [];
  for (let r = 0; r < rows; r++) {
    const line: string[] = [];
    for (let c = 0; c < cols; c++) {
      const ch = stage.grid[r][c] ?? '#';
      const centre = cellCenter([c, r]);
      if (ch === '@') { start = centre; line.push(floor); }
      else if (ch === 'X') { exit = centre; line.push(floor); }
      else if (ch === 'K' || ch === 'P' || ch === 'G') {
        const kind = ch === 'K' ? 'key' : ch === 'P' ? 'pebbles' : 'ration';
        pickups.push({ kind, x: centre.x, z: centre.z, taken: false, cell: [c, r] });
        line.push(floor);
      } else line.push(ch);
    }
    tiles.push(line);
  }
  return { cols, rows, tiles, start, exit, pickups };
}
