import { describe, expect, it } from 'vitest';
import { archetypeById } from '../archetypes';
import { Cell, type FloorPlan, type Lot, type Room, type Zone } from '../types';
import { planBuilding } from './planner';

const ZONES: Zone[] = ['res', 'com', 'ind', 'mil', 'park', 'farm'];
const SIZES: Array<[number, number]> = [
  [5, 5],
  [8, 6],
  [10, 10],
  [14, 9],
  [13, 13],
];
const SEEDS = Array.from({ length: 20 }, (_, i) => 1000 + i * 7919);

function lotFor(zone: Zone, w: number, h: number, seed: number): Lot {
  return { id: 1, x: 0, y: 0, w, h, zone, door: (seed % 4) as 0 | 1 | 2 | 3, seed };
}

/** Inclusive outer wall bounds of a plan's body, in cells. */
function bodyBounds(plan: FloorPlan): { x0: number; y0: number; x1: number; y1: number } {
  const b = plan.body!;
  return { x0: b.x, y0: b.y, x1: b.x + b.w - 1, y1: b.y + b.h - 1 };
}

function inBody(plan: FloorPlan, x: number, y: number): boolean {
  const b = bodyBounds(plan);
  return x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
}

/** Body side of a cell on the body's outer wall: 0 N, 1 E, 2 S, 3 W, -1 otherwise. */
function sideOf(plan: FloorPlan, x: number, y: number): number {
  const b = bodyBounds(plan);
  if (!inBody(plan, x, y)) return -1;
  if (y === b.y0) return 0;
  if (x === b.x1) return 1;
  if (y === b.y1) return 2;
  if (x === b.x0) return 3;
  return -1;
}

function inRoom(r: Room, x: number, y: number): boolean {
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}

function featuresOf(plan: FloorPlan): readonly string[] {
  return archetypeById(plan.arch)?.features ?? [];
}

/** Which rooms can be walked to from the exterior door(s), by flood fill over floor and door cells. */
function reachableRooms(plan: FloorPlan): boolean[] {
  const W = plan.w * 4;
  const H = plan.h * 4;
  const cells = plan.cells;
  const b = bodyBounds(plan);
  const seen = new Uint8Array(W * H);
  const queue: number[] = [];
  for (const d of exteriorDoors(plan)) {
    const x = d % W;
    const y = Math.floor(d / W);
    const s = sideOf(plan, x, y);
    const ix = s === 1 ? x - 1 : s === 3 ? x + 1 : x;
    const iy = s === 0 ? y + 1 : s === 2 ? y - 1 : y;
    const i = iy * W + ix;
    if (!seen[i]) {
      seen[i] = 1;
      queue.push(i);
    }
  }
  const passable = (i: number): boolean => cells[i] === Cell.Floor || cells[i] === Cell.Door;
  while (queue.length > 0) {
    const i = queue.pop() as number;
    const x = i % W;
    const y = Math.floor(i / W);
    const next = [
      [x + 1, y],
      [x - 1, y],
      [x, y + 1],
      [x, y - 1],
    ];
    for (const [nx, ny] of next) {
      if (nx < b.x0 || ny < b.y0 || nx > b.x1 || ny > b.y1) continue;
      const j = ny * W + nx;
      if (seen[j] || !passable(j)) continue;
      seen[j] = 1;
      queue.push(j);
    }
  }
  return plan.rooms.map((r) => seen[r.y * W + r.x] === 1);
}

/** Door cells on the body's outer wall (the exterior door, or the six cells of a bigdoor). */
function exteriorDoors(plan: FloorPlan): number[] {
  const W = plan.w * 4;
  const H = plan.h * 4;
  const out: number[] = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (sideOf(plan, x, y) >= 0 && plan.cells[y * W + x] === Cell.Door) out.push(y * W + x);
    }
  }
  return out;
}

describe('planBuilding', () => {
  for (const zone of ZONES) {
    for (const [w, h] of SIZES) {
      describe(`${zone} ${w}x${h}`, () => {
        it('rooms partition the body interior with no overlap and no void inside the body', () => {
          for (const seed of SEEDS) {
            const lot = lotFor(zone, w, h, seed);
            const plan = planBuilding(lot);
            const W = w * 4;
            const H = h * 4;
            const b = bodyBounds(plan);
            expect(plan.cells.length).toBe(W * H);
            // Outside the body everything is yard.
            for (let y = 0; y < H; y++) {
              for (let x = 0; x < W; x++) {
                if (!inBody(plan, x, y)) expect(plan.cells[y * W + x]).toBe(Cell.Void);
              }
            }
            for (let y = b.y0; y <= b.y1; y++) {
              for (let x = b.x0; x <= b.x1; x++) expect(plan.cells[y * W + x]).not.toBe(Cell.Void);
            }
            for (let a = 0; a < plan.rooms.length; a++) {
              for (let c = a + 1; c < plan.rooms.length; c++) {
                const p = plan.rooms[a];
                const q = plan.rooms[c];
                const overlap = p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h;
                expect(overlap).toBe(false);
              }
            }
            // Interior floor belongs to exactly one room. Ruined walls leave floor gaps on the wall line, and an
            // open pavilion has no walls, so its rooms cover the whole body.
            const open = featuresOf(plan).includes('open');
            const pad = open ? 0 : 1;
            let badFloor = 0;
            for (let y = b.y0 + pad; y <= b.y1 - pad; y++) {
              for (let x = b.x0 + pad; x <= b.x1 - pad; x++) {
                if (plan.cells[y * W + x] !== Cell.Floor) continue;
                const owners = plan.rooms.filter((r) => inRoom(r, x, y)).length;
                if (owners !== 1) badFloor++;
              }
            }
            expect(badFloor).toBe(0);
          }
        });

        it('has the exterior door(s) on the lot door side (none for open pavilions)', () => {
          for (const seed of SEEDS) {
            const lot = lotFor(zone, w, h, seed);
            const plan = planBuilding(lot);
            const W = w * 4;
            const doors = exteriorDoors(plan);
            if (featuresOf(plan).includes('open')) {
              expect(doors.length).toBe(0);
              continue;
            }
            expect(doors.length).toBeGreaterThan(0);
            for (const d of doors) expect(sideOf(plan, d % W, Math.floor(d / W))).toBe(lot.door);
            if (!featuresOf(plan).includes('bigdoor')) expect(doors.length).toBe(1);
          }
        });

        it('makes every room reachable from the exterior door', () => {
          for (const seed of SEEDS) {
            const plan = planBuilding(lotFor(zone, w, h, seed));
            if (featuresOf(plan).includes('open')) continue;
            const reached = reachableRooms(plan);
            expect(reached.every((r) => r)).toBe(true);
          }
        });

        it('has a known archetype and a body inside the lot', () => {
          for (const seed of SEEDS) {
            const lot = lotFor(zone, w, h, seed);
            const plan = planBuilding(lot);
            expect(archetypeById(plan.arch)).toBeDefined();
            expect(plan.storeys).toBeGreaterThanOrEqual(1);
            const b = plan.body!;
            expect(b.x).toBeGreaterThanOrEqual(0);
            expect(b.y).toBeGreaterThanOrEqual(0);
            expect(b.x + b.w).toBeLessThanOrEqual(w * 4);
            expect(b.y + b.h).toBeLessThanOrEqual(h * 4);
          }
        });
      });
    }
  }

  it('is deterministic for the same lot', () => {
    for (const zone of ZONES) {
      const lot = lotFor(zone, 10, 10, 4242);
      const a = planBuilding(lot);
      const b = planBuilding(lot);
      expect(Array.from(a.cells)).toEqual(Array.from(b.cells));
      expect(a.rooms).toEqual(b.rooms);
      expect(a.body).toEqual(b.body);
    }
  });

  it('differs between seeds for a 10x10 res lot', () => {
    const plans = SEEDS.map((seed) => planBuilding(lotFor('res', 10, 10, seed)));
    const distinct = new Set(plans.map((p) => p.cells.join(',')));
    expect(distinct.size).toBeGreaterThan(1);
  });

  it('uses at least four archetypes across 200 lots of each zone, 7..26 tiles', () => {
    const arches = new Set<string>();
    for (const zone of ZONES) {
      for (let i = 0; i < 200; i++) {
        const w = 7 + ((i * 7) % 20);
        const h = 7 + ((i * 13) % 20);
        const plan = planBuilding(lotFor(zone, w, h, 5000 + i * 104729 + zone.length));
        arches.add(plan.arch!);
        const b = plan.body!;
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.y).toBeGreaterThanOrEqual(0);
        expect(b.x + b.w).toBeLessThanOrEqual(w * 4);
        expect(b.y + b.h).toBeLessThanOrEqual(h * 4);
      }
    }
    expect(arches.size).toBeGreaterThanOrEqual(4);
  });

  it('plans a 14x9 lot in under 5 ms on average', () => {
    const lot = lotFor('res', 14, 9, 99);
    planBuilding(lot);
    const runs = 50;
    const t0 = performance.now();
    for (let i = 0; i < runs; i++) planBuilding({ ...lot, seed: 99 + i });
    const avg = (performance.now() - t0) / runs;
    expect(avg).toBeLessThan(5);
  });
});
