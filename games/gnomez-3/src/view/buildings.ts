// Buildings with interiors, extruded from planBuilding floor plans, plus Tall landmark massing (E4.2).
// One merged vertex-coloured mesh per material per building (walls, floor, floor tint, trim, roof).
import * as THREE from 'three';
import { LAYER, flatLayer } from '@lawn/depth';
import type { Lot, RoomKind, FloorPlan } from '../world/types';
import type { Vec3 } from '../game/types';
import { planBuilding } from '../world/interiors/planner';
import { Cell, CELL_M, GeoBuilder, WALL_H, rectsOfKind, type Box } from './buildingsGeometry';

export type { Box } from './buildingsGeometry';

const BUILD_RANGE = 300;
const LANDMARK_RANGE = 1000;
const KEEP_EXTRA = 60;
const MAX_BUILDS_PER_UPDATE = 2;

const ZONE_WALL: Record<string, number> = {
  res: 0xc08a6a, com: 0x7f93a3, ind: 0x9a5a3c, mil: 0x6f7650, farm: 0x8a6a45, park: 0x8a8a78,
};
const ROOM_TINT: Record<RoomKind, number> = {
  hall: 0x8a7a66, living: 0x9a6e55, kitchen: 0xb0b39a, bed: 0x7a8aa0, bath: 0x8ab0b0,
  store: 0x7a7468, office: 0x8f8a78, workshop: 0x6f6a62, barracks: 0x6a7058,
};

interface Entry {
  group: THREE.Group;
  roof: THREE.Mesh | null;
  footprint: { x0: number; z0: number; x1: number; z1: number };
  colliders: Box[];
}

function hash(seed: number, n: number): number {
  let h = (seed ^ (n * 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  return (h >>> 8) / 0xffffff;
}

function vary(base: number, seed: number, n: number, amt = 0.16): THREE.Color {
  const c = new THREE.Color(base);
  const k = 1 + (hash(seed, n) - 0.5) * amt * 2;
  return c.multiplyScalar(k);
}

export function createBuildings(scene: THREE.Scene, heightAt: (x: number, z: number) => number = () => 0): {
  update(center: Vec3, lots: Lot[], originX: number, originY: number): void;
  colliders(): Box[];
  dispose(): void;
} {
  const mk = (flat?: number): THREE.MeshLambertMaterial => {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true });
    if (flat !== undefined) flatLayer(m, flat);
    return m;
  };
  const wallMat = mk();
  const trimMat = mk();
  const floorMat = mk();
  const roofMat = mk();
  const tintMat = mk(LAYER.area + 1);
  const entries = new Map<number, Entry>();
  const plans = new Map<number, FloorPlan>();
  let cache: Box[] = [];
  let dirty = false;

  function meshOf(g: GeoBuilder, mat: THREE.Material, name: string): THREE.Mesh | null {
    if (g.empty) return null;
    const m = new THREE.Mesh(g.build(), mat);
    m.name = name;
    m.matrixAutoUpdate = false;
    return m;
  }

  function buildHouse(lot: Lot): Entry {
    let plan = plans.get(lot.id);
    if (!plan) { plan = planBuilding(lot); plans.set(lot.id, plan); }
    const ox = lot.x * 2;
    const oz = lot.y * 2;
    const wM = lot.w * 2;
    const dM = lot.h * 2;
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 0; i <= 2; i++) for (let j = 0; j <= 2; j++) {
      const h = heightAt(ox + (wM * i) / 2, oz + (dM * j) / 2);
      lo = Math.min(lo, h); hi = Math.max(hi, h);
    }
    const S = hi + 0.05; // slab top, clearly proud of the ground
    const wallCol = vary(ZONE_WALL[lot.zone] ?? 0x999999, lot.seed, 1);
    const trimCol = wallCol.clone().multiplyScalar(0.75);
    const roofCol = vary(lot.zone === 'ind' ? 0x5a4a44 : 0x55504c, lot.seed, 2, 0.2);
    const walls = new GeoBuilder();
    const trim = new GeoBuilder();
    const floor = new GeoBuilder();
    const tint = new GeoBuilder();
    const roof = new GeoBuilder();
    const colliders: Box[] = [];
    const rect = (r: { x: number; y: number; w: number; h: number }, y0: number, y1: number): Box => ({
      minX: ox + r.x * CELL_M, maxX: ox + (r.x + r.w) * CELL_M,
      minZ: oz + r.y * CELL_M, maxZ: oz + (r.y + r.h) * CELL_M, minY: y0, maxY: y1,
    });

    // Foundation: plinth down to the lowest ground, slab on top (plinth inset, slab embeds it).
    floor.addBox({ minX: ox + 0.1, maxX: ox + wM - 0.1, minZ: oz + 0.1, maxZ: oz + dM - 0.1, minY: lo - 0.5, maxY: S - 0.1 }, 0x6b6660);
    floor.addBox({ minX: ox, maxX: ox + wM, minZ: oz, maxZ: oz + dM, minY: S - 0.2, maxY: S }, vary(0x8a857c, lot.seed, 3, 0.08));
    for (const rm of plan.rooms) {
      tint.addQuadUp(ox + rm.x * CELL_M, oz + rm.y * CELL_M, ox + (rm.x + rm.w) * CELL_M, oz + (rm.y + rm.h) * CELL_M,
        S + 0.01, vary(ROOM_TINT[rm.kind] ?? 0x888888, lot.seed, 10 + rm.id, 0.06));
    }
    // Walls (bottom embedded 2 cm in the slab; tops stop 5 cm under the roof).
    for (const r of rectsOfKind(plan, Cell.Wall)) {
      const b = rect(r, S - 0.02, S + WALL_H);
      walls.addBox(b, wallCol);
      colliders.push(b);
    }
    for (const r of rectsOfKind(plan, Cell.Door)) trim.addBox(rect(r, S + 2.1, S + WALL_H), trimCol);
    for (const r of rectsOfKind(plan, Cell.Window)) {
      const sill = rect(r, S - 0.02, S + 0.9);
      trim.addBox(sill, trimCol);
      colliders.push(sill);
      trim.addBox(rect(r, S + 2.0, S + WALL_H), trimCol);
    }
    roof.addBox({ minX: ox - 0.2, maxX: ox + wM + 0.2, minZ: oz - 0.2, maxZ: oz + dM + 0.2, minY: S + WALL_H + 0.05, maxY: S + WALL_H + 0.35 }, roofCol);

    const group = new THREE.Group();
    group.name = `building-${lot.id}`;
    const roofMesh = meshOf(roof, roofMat, 'roof');
    for (const m of [meshOf(walls, wallMat, 'walls'), meshOf(trim, trimMat, 'trim'), meshOf(floor, floorMat, 'floor'),
      meshOf(tint, tintMat, 'floorTint'), roofMesh]) {
      if (m) group.add(m);
    }
    return { group, roof: roofMesh, footprint: { x0: ox, z0: oz, x1: ox + wM, z1: oz + dM }, colliders };
  }

  function buildLandmark(lot: Lot): Entry {
    const ox = lot.x * 2;
    const oz = lot.y * 2;
    const W = lot.w * 2;
    const D = lot.h * 2;
    const cx = ox + W / 2;
    const cz = oz + D / 2;
    const g0 = heightAt(cx, cz);
    const parts = new GeoBuilder();
    const colliders: Box[] = [];
    const solid = (b: Box, col: number | THREE.Color): void => { parts.addBox(b, col); colliders.push(b); };
    const box = (x: number, y: number, z: number, sx: number, sy: number, sz: number): Box => ({
      minX: cx + x - sx / 2, maxX: cx + x + sx / 2, minY: g0 + y, maxY: g0 + y + sy, minZ: cz + z - sz / 2, maxZ: cz + z + sz / 2,
    });
    /** Cylinder standing on y (base), axis 'y'; for 'x'/'z' y is the centre height. */
    const cyl = (x: number, y: number, z: number, rT: number, rB: number, h: number, axis: 'y' | 'x' | 'z', col: number, seg = 20, collide = true): void => {
      const geo = new THREE.CylinderGeometry(rT, rB, h, seg);
      if (axis === 'x') geo.rotateZ(Math.PI / 2); else if (axis === 'z') geo.rotateX(Math.PI / 2); else geo.translate(0, h / 2, 0);
      geo.translate(cx + x, g0 + y, cz + z);
      const b = parts.addGeo(geo, col);
      if (collide) colliders.push(b);
    };
    const rust = 0x8a4b2d, moss = 0x5f7a4a, faded = 0x6f8f9a, terra = 0xb0643c, wood = 0x7a5a3a, steel = 0x6a6e70;
    const id = lot.landmark;
    if (id === 'wheelbarrow') {
      solid(box(-4, 14, 0, 30, 22, 20), faded);
      cyl(21, 10.8, 0, 11, 11, 4, 'z', steel, 24); // wheel
      solid(box(-9, 0, -8, 3, 14.5, 3), wood);
      solid(box(-9, 0, 8, 3, 14.5, 3), wood);
      solid(box(-12, 18, -7, 22, 2.5, 2), wood);                // handles
      solid(box(-12, 18, 7, 22, 2.5, 2), wood);
    } else if (id === 'hosepipe-aqueduct') {
      const L = Math.max(W - 4, 20);
      cyl(0, 46, 0, 5, 5, L, 'x', moss, 20);
      for (let x = -Math.floor((L / 2 - 5) / 20) * 20; x <= L / 2 - 5; x += 20) solid(box(x, 0, 0, 5, 40, 10), 0x7d7766);
      for (let i = -2; i <= 2; i++) cyl(i * 20 + 10, 46, 0, 5.8, 5.8, 1.4, 'x', 0x4f6a3a, 20, false);
    } else if (id === 'flower-pot-hill') {
      cyl(0, 0, 0, 24, 16, 60, 'y', terra, 28);
      cyl(0, 54, 0, 27, 27, 8, 'y', 0xa3562f, 28);
      cyl(0, 60.5, 0, 25, 25, 3.5, 'y', 0x4a3b2c, 28, false);
      cyl(0, 64, 0, 9, 22, 12, 'y', moss, 20);
    } else if (id === 'trowel') {
      const lean = THREE.MathUtils.degToRad(25);
      const bladeG = new THREE.BoxGeometry(14, 1, 50); bladeG.rotateX(Math.PI / 2); bladeG.translate(0, 25, 0);
      const ferG = new THREE.CylinderGeometry(1.6, 1.6, 6.5, 12); ferG.translate(0, 52.7, 0);
      const handG = new THREE.CylinderGeometry(2.6, 2.6, 25, 14); handG.translate(0, 67.5, 0);
      for (const [geo, col] of [[bladeG, steel], [ferG, rust], [handG, wood]] as const) {
        geo.rotateX(lean); geo.translate(cx, g0 - 2, cz - 12);
        colliders.push(parts.addGeo(geo, col));
      }
    } else if (id === 'watering-can') {
      cyl(-3, 0, 0, 12, 13, 36, 'y', faded, 24);
      cyl(-3, 35.5, 0, 9, 9, 2.5, 'y', rust, 24, false);
      const spout = new THREE.CylinderGeometry(1.6, 3, 24, 12); spout.translate(0, 12, 0); spout.rotateZ(-Math.PI / 2 + 0.6);
      spout.translate(cx + 7, g0 + 6, cz);
      colliders.push(parts.addGeo(spout, faded));
      cyl(21, 27, 0, 4.5, 4.5, 2, 'x', rust, 16);
      solid(box(-17, 8, 0, 2, 26, 2.5), rust);
      solid(box(-12, 32, 0, 12, 2, 2.5), rust);
    } else if (id === 'sundial') {
      cyl(0, 0, 0, 7, 8, 25, 'y', 0x9a968a, 24);
      cyl(0, 24, 0, 15, 15, 2, 'y', 0x8a8a7e, 32);
      const gn = new THREE.BoxGeometry(1.6, 18, 20); gn.rotateX(-0.9); gn.translate(cx, g0 + 24 + 7, cz);
      colliders.push(parts.addGeo(gn, rust));
    } else {
      solid(box(0, 0, 0, Math.min(W, 20), 30, Math.min(D, 20)), 0x8a8a7e);
    }
    const mesh = meshOf(parts, wallMat, 'landmark');
    const group = new THREE.Group();
    group.name = `landmark-${lot.id}`;
    if (mesh) group.add(mesh);
    return { group, roof: null, footprint: { x0: ox, z0: oz, x1: ox + W, z1: oz + D }, colliders };
  }

  function drop(id: number): void {
    const e = entries.get(id);
    if (!e) return;
    scene.remove(e.group);
    e.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose(); });
    entries.delete(id);
    dirty = true;
  }

  return {
    update(center, lots, _originX, _originY) {
      void _originX; void _originY;
      const want = new Map<number, { lot: Lot; d: number; tall: boolean }>();
      for (const lot of lots) {
        const lm = lot.landmark;
        if (lm && lm.startsWith('site:')) continue;
        const tall = !!lm;
        const dx = lot.x * 2 + lot.w - center.x;
        const dz = lot.y * 2 + lot.h - center.z;
        const d = Math.hypot(dx, dz);
        const keep = entries.has(lot.id) ? KEEP_EXTRA : 0;
        if (d <= (tall ? LANDMARK_RANGE : BUILD_RANGE) + keep) want.set(lot.id, { lot, d, tall });
      }
      for (const id of [...entries.keys()]) if (!want.has(id)) drop(id);
      const todo = [...want.values()].filter((w) => !entries.has(w.lot.id)).sort((a, b) => a.d - b.d);
      for (const w of todo.slice(0, MAX_BUILDS_PER_UPDATE)) {
        const e = w.tall ? buildLandmark(w.lot) : buildHouse(w.lot);
        entries.set(w.lot.id, e);
        scene.add(e.group);
        dirty = true;
      }
      for (const e of entries.values()) {
        if (!e.roof) continue;
        const f = e.footprint;
        e.roof.visible = !(center.x >= f.x0 && center.x <= f.x1 && center.z >= f.z0 && center.z <= f.z1);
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
      for (const m of [wallMat, trimMat, floorMat, roofMat, tintMat]) m.dispose();
      plans.clear();
      cache = [];
    },
  };
}
