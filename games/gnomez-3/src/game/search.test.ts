import { describe, it, expect, beforeEach } from 'vitest';
import type { KernelViews } from '../sim/kernelStream';
import type { Lot, RoomKind } from '../world/types';
import { Cell } from '../world/types';
import { planBuilding } from '../world/interiors/planner';
import {
  roomKindAt,
  findSearchSpot,
  searchTimeS,
  searchAt,
  markSearched,
  isSearched,
  resetSearched,
  createSearcher,
  type SearchSpot,
} from './search';

const PLANE = 2048 * 2048;

function fakeViews(): { views: KernelViews; planes: { food: Uint8Array; water: Uint8Array; gear: Uint8Array } } {
  const food = new Uint8Array(PLANE);
  const water = new Uint8Array(PLANE);
  const gear = new Uint8Array(PLANE);
  const views = { lootFood: food, lootWater: water, lootGear: gear } as unknown as KernelViews;
  return { views, planes: { food, water, gear } };
}

const lot: Lot = { id: 7, x: 100, y: 100, w: 14, h: 12, zone: 'res', door: 0, seed: 4242 };

/** A world tile that is floor inside the lot's real plan, plus its room kind. */
function findFloorTile(l: Lot): { tx: number; ty: number; kind: RoomKind } {
  const plan = planBuilding(l);
  const pw = plan.w * 4;
  for (let cy = 0; cy < plan.h * 4; cy++) {
    for (let cx = 0; cx < pw; cx++) {
      if (plan.cells[cy * pw + cx] !== Cell.Floor) continue;
      const tx = l.x + Math.floor(cx / 4);
      const ty = l.y + Math.floor(cy / 4);
      const kind = roomKindAt(l, tx, ty);
      if (kind) return { tx, ty, kind };
    }
  }
  throw new Error('no floor tile in test lot');
}

describe('searchTimeS', () => {
  it('matches the room timing table', () => {
    expect(searchTimeS('kitchen')).toBe(4);
    expect(searchTimeS('store')).toBe(4);
    expect(searchTimeS('workshop')).toBe(3);
    expect(searchTimeS('office')).toBe(3);
    expect(searchTimeS('bed')).toBe(3);
    expect(searchTimeS('bath')).toBe(3);
    expect(searchTimeS('living')).toBe(2.5);
    expect(searchTimeS('hall')).toBe(2.5);
    expect(searchTimeS('barracks')).toBe(2.5);
  });
});

describe('roomKindAt', () => {
  it('finds a room kind inside a real lot plan and null outside', () => {
    const { tx, ty, kind } = findFloorTile(lot);
    expect(roomKindAt(lot, tx, ty)).toBe(kind);
    expect(roomKindAt(lot, lot.x - 1, lot.y)).toBeNull();
    expect(roomKindAt(lot, lot.x + lot.w, lot.y + 1)).toBeNull();
  });
});

describe('searchAt', () => {
  beforeEach(() => resetSearched());

  it('is deterministic for the same input', () => {
    const { views } = fakeViews();
    const a = searchAt(views, 500, 600, 'kitchen');
    const b = searchAt(views, 500, 600, 'kitchen');
    expect(a).toEqual(b);
  });

  it('drains a loot plane and caps it at 4', () => {
    const { views, planes } = fakeViews();
    const idx = 600 * 2048 + 500;
    planes.food[idx] = 9;
    planes.gear[idx] = 2;
    const out = searchAt(views, 500, 600, null as unknown as string | null);
    expect(out).toEqual({});
    expect(planes.food[idx]).toBe(9); // null room does not drain

    const got = searchAt(views, 500, 600, 'hall');
    expect(got.food).toBe(4);
    expect(got.gear).toBeGreaterThanOrEqual(2);
    expect(planes.food[idx]).toBe(0);
    expect(planes.gear[idx]).toBe(0);
  });

  it('differs by room kind', () => {
    const { views } = fakeViews();
    const kitchen = searchAt(views, 10, 20, 'kitchen');
    const workshop = searchAt(views, 10, 20, 'workshop');
    expect(kitchen).not.toEqual(workshop);
    expect(Object.keys(workshop)).toContain('mats');
    expect(workshop.mats ?? 0).toBeGreaterThanOrEqual(0);
  });

  it('returns nothing for a null room', () => {
    const { views } = fakeViews();
    expect(searchAt(views, 1, 2, null)).toEqual({});
  });

  it('never yields sourgrass, torch or serum', () => {
    const { views } = fakeViews();
    const rooms: RoomKind[] = ['hall', 'living', 'kitchen', 'bed', 'bath', 'store', 'office', 'workshop', 'barracks'];
    for (const r of rooms) {
      for (let t = 0; t < 20; t++) {
        const out = searchAt(views, t, t * 3, r);
        expect(out.sourgrass).toBeUndefined();
        expect(out.torch).toBeUndefined();
        expect(out.serum).toBeUndefined();
      }
    }
  });
});

describe('findSearchSpot and searched set', () => {
  beforeEach(() => resetSearched());

  it('finds the nearest spot inside a lot and skips searched ones', () => {
    const { tx, ty, kind } = findFloorTile(lot);
    const spot = findSearchSpot([lot], tx + 0.5, ty + 0.5);
    expect(spot).not.toBeNull();
    expect(spot!.lotId).toBe(lot.id);
    expect(spot!.room).toBe(roomKindAt(lot, spot!.tileX, spot!.tileY));
    expect(spot!.room).toBe(kind);
    markSearched(spot!);
    expect(isSearched(spot!)).toBe(true);
    const next = findSearchSpot([lot], tx + 0.5, ty + 0.5);
    expect(next === null || next.tileX !== spot!.tileX || next.tileY !== spot!.tileY).toBe(true);
  });

  it('returns null far from any lot', () => {
    expect(findSearchSpot([lot], 0.5, 0.5)).toBeNull();
  });
});

describe('createSearcher', () => {
  beforeEach(() => resetSearched());

  const spot: SearchSpot = { lotId: 1, tileX: 5, tileY: 6, room: 'kitchen' }; // 4 s

  it('accumulates while held, resets on release', () => {
    const s = createSearcher();
    const r1 = s.update(1, true, spot);
    expect(r1.progress).toBeCloseTo(0.25);
    expect(r1.done).toBe(false);
    const r2 = s.update(1, false, spot);
    expect(r2.progress).toBe(0);
    const r3 = s.update(1, true, spot);
    expect(r3.progress).toBeCloseTo(0.25);
  });

  it('resets when the spot changes', () => {
    const s = createSearcher();
    s.update(2, true, spot);
    const other: SearchSpot = { ...spot, tileX: 99 };
    const r = s.update(1, true, other);
    expect(r.progress).toBeCloseTo(0.25);
  });

  it('completes once, marks the spot searched, then gives progress 0', () => {
    const s = createSearcher();
    let doneCount = 0;
    for (let i = 0; i < 10; i++) {
      const r = s.update(0.5, true, spot);
      if (r.done) doneCount++;
    }
    expect(doneCount).toBe(1);
    expect(isSearched(spot)).toBe(true);
    const after = s.update(0.5, true, spot);
    expect(after.progress).toBe(0);
    expect(after.done).toBe(false);
  });

  it('gives progress 0 for null spot', () => {
    const s = createSearcher();
    expect(s.update(1, true, null)).toEqual({ progress: 0, done: false, spot: null });
  });
});
