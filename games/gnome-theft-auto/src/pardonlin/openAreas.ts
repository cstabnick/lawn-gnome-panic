// Open-area audit (W4-14): finds the places in Pardonlin where a circle wider than the limit fits with no building,
// prop, tree, path, road, river or water in it. Pure maths over the district plans; fill.ts uses the same field to
// plant what is missing, and the regression test and the audit probe call findOpenAreas. A tree is a prop whose id
// says so (euro-plane-tree, ...): it fills TREE_CROWN metres round its trunk.
import { waterAt } from '../terrain/terrain';
import { cornersOf, PARDONLIN_RECT, townLines, type Footprint } from './layout';
import { buildingFootprint, propFootprint, type DistrictPlan, type PlanProp } from './plan';
import type { EuroPlacement } from '../eurokit/street';

export interface OpenArea { x: number; z: number; /** Radius of the empty circle (m). */ r: number }

/** An open area is a circle wider than this across (m) with nothing in it. */
export const OPEN_AREA_LIMIT = 12;
/** How far a tree's crown fills round the trunk (m): a plane tree is about 5 m wide. */
export const TREE_CROWN = 2.5;
/** The town's east edge: the Wickets fence stands at x -1397. */
export const EAST_EDGE = -1400;
/** Audit grid pitch (m). */
export const CELL = 2;
const HASH = 8;

interface Ob { x: number; z: number; half: number }

function edgePoints(f: Footprint, step: number, out: Ob[]): void {
  const cs = cornersOf(f);
  for (let i = 0; i < 4; i++) {
    const [ax, az] = cs[i], [bx, bz] = cs[(i + 1) % 4];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
    for (let k = 0; k <= n; k++) out.push({ x: ax + ((bx - ax) * k) / n, z: az + ((bz - az) * k) / n, half: 0 });
  }
}

function buildingObstacles(b: EuroPlacement, out: Ob[]): void {
  const f = buildingFootprint(b);
  if (f) edgePoints(f, 1.5, out);
}

function propObstacles(p: PlanProp, out: Ob[]): void {
  const f = propFootprint(p);
  if (f) edgePoints(f, 1.5, out);
  out.push({ x: p.x, z: p.z, half: /tree/.test(p.id) ? TREE_CROWN : 0.3 });
}

/** Whether a circle of radius `need` at (x, z) touches water (the centre and eight points on the rim). */
export function wetAt(x: number, z: number, need: number): boolean {
  if (waterAt(x, z)) return true;
  for (let a = 0; a < 8; a++) if (waterAt(x + Math.cos(a * 0.785) * need, z + Math.sin(a * 0.785) * need)) return true;
  return false;
}

/** Everything that fills space, hashed so the distance to the nearest thing is cheap. */
export class ClearanceField {
  private grid = new Map<string, Ob[]>();

  constructor(plans: readonly DistrictPlan[]) {
    const out: Ob[] = [];
    for (const plan of plans) {
      for (const b of plan.buildings) buildingObstacles(b, out);
      for (const p of plan.props) propObstacles(p, out);
    }
    const { roads, paths, river } = townLines();
    for (const s of [...roads, ...paths, ...river]) out.push({ x: s.x, z: s.z, half: s.half });
    for (const o of out) this.insert(o);
  }

  private insert(o: Ob): void {
    const k = `${Math.floor(o.x / HASH)},${Math.floor(o.z / HASH)}`;
    const list = this.grid.get(k);
    if (list) list.push(o); else this.grid.set(k, [o]);
  }

  addProp(p: PlanProp): void {
    const out: Ob[] = [];
    propObstacles(p, out);
    for (const o of out) this.insert(o);
  }

  /** Radius of the largest empty circle centred here, or `cap` when it is bigger (the town edge counts as a wall). */
  clearanceAt(x: number, z: number, cap = 1e9): number {
    let clear = Math.min(cap, x - PARDONLIN_RECT.minX, EAST_EDGE - x, z - PARDONLIN_RECT.minZ, PARDONLIN_RECT.maxZ - z);
    const gx = Math.floor(x / HASH), gz = Math.floor(z / HASH);
    // Obstacles reach out to 8 m + their own half; a 3-cell reach covers every case the limit asks about.
    for (let i = -3; i <= 3; i++) {
      for (let j = -3; j <= 3; j++) {
        const list = this.grid.get(`${gx + i},${gz + j}`);
        if (!list) continue;
        for (const o of list) clear = Math.min(clear, Math.hypot(o.x - x, o.z - z) - o.half);
      }
    }
    return clear;
  }
}

/** Every audit cell whose empty circle is wider than `limit`, with its radius (capped at 3 cells' reach). */
export function openCells(field: ClearanceField, limit = OPEN_AREA_LIMIT): OpenArea[] {
  const need = limit / 2;
  const out: OpenArea[] = [];
  for (let x = PARDONLIN_RECT.minX + 2; x <= EAST_EDGE; x += CELL) {
    for (let z = PARDONLIN_RECT.minZ + 2; z <= PARDONLIN_RECT.maxZ - 2; z += CELL) {
      const r = field.clearanceAt(x, z, 24);
      if (r <= need || wetAt(x, z, need)) continue;
      out.push({ x, z, r });
    }
  }
  return out;
}

/** The open areas, largest first, no two sharing a centre inside the other's circle. */
export function findOpenAreas(plans: readonly DistrictPlan[], limit = OPEN_AREA_LIMIT): OpenArea[] {
  const found = openCells(new ClearanceField(plans), limit).sort((a, b) => b.r - a.r);
  const kept: OpenArea[] = [];
  for (const f of found) {
    if (kept.every((k) => Math.hypot(k.x - f.x, k.z - f.z) > Math.max(k.r, f.r))) kept.push(f);
  }
  return kept;
}
