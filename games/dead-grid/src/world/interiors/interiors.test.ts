import { describe, expect, it } from 'vitest';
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

/** Outer wall side of a cell on the perimeter: 0 N, 1 E, 2 S, 3 W, -1 otherwise. */
function sideOf(x: number, y: number, W: number, H: number): number {
  if (y === 0) return 0;
  if (x === W - 1) return 1;
  if (y === H - 1) return 2;
  if (x === 0) return 3;
  return -1;
}

function inRoom(r: Room, x: number, y: number): boolean {
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}

function reachableRooms(plan: FloorPlan): boolean[] {
  const W = plan.w * 4;
  const H = plan.h * 4;
  const cells = plan.cells;
  const doorIdx = findExteriorDoor(plan);
  const dx = doorIdx % W;
  const dy = Math.floor(doorIdx / W);
  const sx = dy === 0 ? dx : dx === W - 1 ? W - 2 : dx === 0 ? 1 : dx;
  const sy = dy === 0 ? 1 : dy === H - 1 ? H - 2 : dy;
  const seen = new Uint8Array(W * H);
  const queue: number[] = [sy * W + sx];
  seen[sy * W + sx] = 1;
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
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const j = ny * W + nx;
      if (seen[j] || !passable(j)) continue;
      seen[j] = 1;
      queue.push(j);
    }
  }
  return plan.rooms.map((r) => seen[r.y * W + r.x] === 1);
}

function exteriorDoors(plan: FloorPlan): number[] {
  const W = plan.w * 4;
  const H = plan.h * 4;
  const out: number[] = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (sideOf(x, y, W, H) >= 0 && plan.cells[y * W + x] === Cell.Door) out.push(y * W + x);
    }
  }
  return out;
}

function findExteriorDoor(plan: FloorPlan): number {
  const doors = exteriorDoors(plan);
  if (doors.length !== 1) throw new Error(`expected one exterior door, got ${doors.length}`);
  return doors[0];
}

describe('planBuilding', () => {
  for (const zone of ZONES) {
    for (const [w, h] of SIZES) {
      describe(`${zone} ${w}x${h}`, () => {
        it('partitions the interior into rooms with no overlap and no void', () => {
          for (const seed of SEEDS) {
            const lot = lotFor(zone, w, h, seed);
            const plan = planBuilding(lot);
            const W = w * 4;
            const H = h * 4;
            expect(plan.cells.length).toBe(W * H);
            expect(plan.cells.includes(Cell.Void)).toBe(false);
            for (let a = 0; a < plan.rooms.length; a++) {
              for (let b = a + 1; b < plan.rooms.length; b++) {
                const p = plan.rooms[a];
                const q = plan.rooms[b];
                const overlap = p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h;
                expect(overlap).toBe(false);
              }
            }
            let badFloor = 0;
            for (let y = 1; y < H - 1; y++) {
              for (let x = 1; x < W - 1; x++) {
                if (plan.cells[y * W + x] !== Cell.Floor) continue;
                const owners = plan.rooms.filter((r) => inRoom(r, x, y)).length;
                if (owners !== 1) badFloor++;
              }
            }
            expect(badFloor).toBe(0);
          }
        });

        it('has exactly one exterior door, on the lot door side', () => {
          for (const seed of SEEDS) {
            const lot = lotFor(zone, w, h, seed);
            const plan = planBuilding(lot);
            const W = w * 4;
            const H = h * 4;
            const doors = exteriorDoors(plan);
            expect(doors.length).toBe(1);
            expect(sideOf(doors[0] % W, Math.floor(doors[0] / W), W, H)).toBe(lot.door);
          }
        });

        it('makes every room reachable from the exterior door', () => {
          for (const seed of SEEDS) {
            const plan = planBuilding(lotFor(zone, w, h, seed));
            const reached = reachableRooms(plan);
            expect(reached.every((r) => r)).toBe(true);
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
    }
  });

  it('differs between seeds for a 10x10 res lot', () => {
    const plans = SEEDS.map((seed) => planBuilding(lotFor('res', 10, 10, seed)));
    const distinct = new Set(plans.map((p) => p.cells.join(',')));
    expect(distinct.size).toBeGreaterThan(1);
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
