// Interior furniture view (world revamp): streams furnishLot() placements into the scene near the player as
// merged static prefab batches, and gives their colliders.
import type * as THREE from 'three';
import { buildStaticPrefabs, disposeStaticBatch } from '@lawn/prefabs';
import type { FloorPlan, Lot } from '../world/types';
import type { Vec3 } from '../game/types';
import { planBuilding } from '../world/interiors/planner';
import { furnishLot } from './furnishPlan';
import { slabTop, type Box } from './buildingsGeometry';

const BUILD_RANGE = 60;
const KEEP_EXTRA = 15;
const MAX_BUILDS_PER_UPDATE = 2;

interface Entry {
  group: THREE.Group | null;
  colliders: Box[];
}

export function createFurniture(scene: THREE.Scene, heightAt: (x: number, z: number) => number): {
  /** `lots` in window-local tiles, as buildings.update gets them. */
  update(center: Vec3, lots: Lot[]): void;
  colliders(): Box[];
  dispose(): void;
} {
  const entries = new Map<number, Entry>();
  const plans = new Map<number, FloorPlan>();
  let cache: Box[] = [];
  let dirty = false;

  function planOf(lot: Lot): FloorPlan {
    let p = plans.get(lot.id);
    if (!p) { p = planBuilding(lot); plans.set(lot.id, p); }
    return p;
  }

  function build(lot: Lot): Entry {
    const placements = furnishLot(lot, planOf(lot));
    if (placements.length === 0) return { group: null, colliders: [] };
    const y = slabTop(lot, heightAt);
    const group = buildStaticPrefabs(
      placements.map((p) => ({ id: p.prefab, x: p.x, y, z: p.z, yaw: p.yaw })),
      { name: `furniture-${lot.id}` },
    );
    scene.add(group);
    const colliders: Box[] = [];
    for (const p of placements) {
      if (p.solidR <= 0) continue;
      colliders.push({
        minX: p.x - p.solidR, maxX: p.x + p.solidR, minZ: p.z - p.solidR, maxZ: p.z + p.solidR,
        minY: y, maxY: y + p.solidH,
      });
    }
    return { group, colliders };
  }

  function drop(id: number): void {
    const e = entries.get(id);
    if (!e) return;
    if (e.group) {
      scene.remove(e.group);
      disposeStaticBatch(e.group);
    }
    entries.delete(id);
    plans.delete(id);
    dirty = true;
  }

  return {
    update(center, lots) {
      const want = new Map<number, { lot: Lot; d: number }>();
      for (const lot of lots) {
        if (lot.landmark) continue;
        const dx = lot.x * 2 + lot.w - center.x;
        const dz = lot.y * 2 + lot.h - center.z;
        const d = Math.hypot(dx, dz);
        const keep = entries.has(lot.id) ? KEEP_EXTRA : 0;
        if (d <= BUILD_RANGE + keep) want.set(lot.id, { lot, d });
      }
      for (const id of [...entries.keys()]) if (!want.has(id)) drop(id);
      const todo = [...want.values()].filter((w) => !entries.has(w.lot.id)).sort((a, b) => a.d - b.d);
      for (const w of todo.slice(0, MAX_BUILDS_PER_UPDATE)) {
        entries.set(w.lot.id, build(w.lot));
        dirty = true;
      }
    },
    colliders() {
      if (dirty) {
        cache = [];
        for (const e of entries.values()) cache.push(...e.colliders);
        dirty = false;
      }
      return cache;
    },
    dispose() {
      for (const id of [...entries.keys()]) drop(id);
      plans.clear();
      cache = [];
      dirty = false;
    },
  };
}
