import { describe, expect, it } from 'vitest';
import { allPrefabs, type PrefabDef } from '@lawn/prefabs';
import { DENY_TAGS, ROOM_TAGS, furnishLot, furnishLotFrom, poolsFor, slotsOf, type FurniturePlacement } from './furnishPlan';
import { planBuilding } from '../world/interiors/planner';
import { makeRng } from '../world/rng';
import { Cell, type FloorPlan, type Lot, type RoomKind } from '../world/types';

const ZONES = ['res', 'com', 'ind', 'mil'] as const;
const KINDS = Object.keys(ROOM_TAGS) as RoomKind[];

function testLots(): Lot[] {
  const rng = makeRng(4242);
  const out: Lot[] = [];
  for (let i = 0; i < 50; i++) {
    out.push({
      id: i + 1, x: 10 + i * 30, y: 10, w: 10 + rng.int(11), h: 10 + rng.int(11),
      zone: ZONES[i % 4], door: (i % 4) as 0 | 1 | 2 | 3, seed: 1000 + i * 7919,
    });
  }
  return out;
}

/** Plan-local cell of a placement (inverse of the furnishPlan coordinate formula). */
function cellOf(lot: Lot, p: FurniturePlacement): { cx: number; cy: number } {
  return { cx: Math.floor((p.x / 2 - lot.x) * 4), cy: Math.floor((p.z / 2 - lot.y) * 4) };
}

function doorCells(plan: FloorPlan): Array<{ cx: number; cy: number }> {
  const W = plan.w * 4;
  const out: Array<{ cx: number; cy: number }> = [];
  for (let i = 0; i < plan.cells.length; i++) if (plan.cells[i] === Cell.Door) out.push({ cx: i % W, cy: Math.floor(i / W) });
  return out;
}

describe('furnishPlan candidates', () => {
  it('every room kind has enough want and storage candidates', () => {
    for (const kind of KINDS) {
      const pools = poolsFor(kind);
      expect(pools.want.length, `${kind} want`).toBeGreaterThanOrEqual(4);
      expect(pools.storage.length, `${kind} storage`).toBeGreaterThanOrEqual(3);
    }
  });

  it('no denied tag reaches a pool', () => {
    for (const kind of KINDS) {
      for (const p of [...poolsFor(kind).want, ...poolsFor(kind).storage]) {
        for (const t of DENY_TAGS) expect(p.def.tags.includes(t), `${p.id} has ${t}`).toBe(false);
      }
    }
  });
});

describe('furnishLot', () => {
  const lots = testLots();

  it('is deterministic', () => {
    for (const lot of lots.slice(0, 10)) {
      const plan = planBuilding(lot);
      expect(JSON.stringify(furnishLot(lot, plan))).toBe(JSON.stringify(furnishLot(lot, planBuilding(lot))));
    }
  });

  it('places every piece inside its room, clear of doors, with storage in each room that has room for it', () => {
    const ids = new Set<string>();
    const denied = new Set<string>(DENY_TAGS);
    let total = 0;
    for (const lot of lots) {
      const plan = planBuilding(lot);
      const placements = furnishLot(lot, plan);
      const doors = doorCells(plan);
      for (const p of placements) {
        total++;
        ids.add(p.prefab);
        const room = plan.rooms.find((r) => r.id === p.room);
        expect(room, `room ${p.room} of lot ${lot.id}`).toBeDefined();
        const { cx, cy } = cellOf(lot, p);
        expect(cx >= room!.x && cx < room!.x + room!.w && cy >= room!.y && cy < room!.y + room!.h, `lot ${lot.id} ${p.prefab} inside`).toBe(true);
        for (const d of doors) {
          expect(Math.max(Math.abs(d.cx - cx), Math.abs(d.cy - cy)) > 1, `lot ${lot.id} ${p.prefab} clear of door`).toBe(true);
        }
        const def = allPrefabs().find((x) => x.id === p.prefab)!;
        expect(def.tags.some((t) => denied.has(t))).toBe(false);
      }
      for (const room of plan.rooms) {
        if (slotsOf(room, plan).length < 2) continue;
        const here = placements.filter((p) => p.room === room.id);
        expect(here.length, `lot ${lot.id} room ${room.id} has pieces`).toBeGreaterThan(0);
        expect(here.some((p) => p.storage), `lot ${lot.id} room ${room.id} has storage`).toBe(true);
      }
    }
    expect(total).toBeGreaterThan(0);
    expect(ids.size).toBeGreaterThanOrEqual(10);
  });

  it('stays stable when one candidate is added (at most 25% of pieces change)', () => {
    const fake: PrefabDef = {
      id: 'test-fake-chair', name: 'Fake chair', category: 'furniture', uses: [], tags: ['chair'], emoji: [],
      about: 'test', examine: ['test'], parts: [],
    };
    const extended = [...allPrefabs(), fake];
    let total = 0;
    let changed = 0;
    for (const lot of lots) {
      const plan = planBuilding(lot);
      const before = furnishLotFrom(lot, plan, allPrefabs());
      const after = furnishLotFrom(lot, plan, extended);
      expect(after.length).toBe(before.length);
      before.forEach((p, i) => {
        total++;
        if (p.prefab !== after[i].prefab) changed++;
      });
    }
    expect(total).toBeGreaterThan(0);
    expect(changed / total).toBeLessThanOrEqual(0.25);
  });
});
