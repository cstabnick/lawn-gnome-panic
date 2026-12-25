// Buildings with interiors, extruded from planBuilding floor plans, plus Tall landmark massing (E4.2).
// One merged vertex-coloured mesh per material per building (walls, floor, floor tint, trim, roof).
import * as THREE from 'three';
import { LAYER, flatLayer } from '@lawn/depth';
import type { Lot, RoomKind, FloorPlan } from '../world/types';
import type { Vec3 } from '../game/types';
import { planBuilding } from '../world/interiors/planner';
import {
  archetypeById, archetypeForLot, coloursFor, roofFor, storeysFor, styleById,
  type BuildingArchetype, type Feature, type RoofKind,
} from '../world/archetypes';
import { buildStaticPrefabs, disposeStaticBatch, type StaticPrefabPlacement } from '@lawn/prefabs';
import {
  Cell, CELL_M, GeoBuilder, addGableEnd, addRoof, addSolid, alongBox, extrude, rectsOfKind, ridgeAlongX, roofRise,
  spanFrame, type Box, type Span, type V3,
} from './buildingsGeometry';

export type { Box } from './buildingsGeometry';

const BUILD_RANGE = 300;
const LANDMARK_RANGE = 1000;
const KEEP_EXTRA = 60;
const MAX_BUILDS_PER_UPDATE = 2;

const ROOM_TINT: Record<RoomKind, number> = {
  hall: 0x8a7a66, living: 0x9a6e55, kitchen: 0xb0b39a, bed: 0x7a8aa0, bath: 0x8ab0b0,
  store: 0x7a7468, office: 0x8f8a78, workshop: 0x6f6a62, barracks: 0x6a7058,
};

interface Entry {
  group: THREE.Group;
  /** Meshes hidden while the player stands inside the footprint: the roof, the upper storeys. */
  hide: THREE.Object3D[];
  footprint: { x0: number; z0: number; x1: number; z1: number };
  colliders: Box[];
  /** Picket fences and veggie beds: one static batch, freed with disposeStaticBatch. */
  yard?: THREE.Group;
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
  const glassMat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.35 });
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
    const a: BuildingArchetype = archetypeById(plan.arch) ?? archetypeForLot(lot);
    const style = styleById(lot.style);
    const has = (f: Feature): boolean => a.features.includes(f);
    const ruined = has('ruined');
    const open = has('open');
    const glass = has('glass');
    const side = lot.door;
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
    const H = a.storeyH; // one storey's wall height
    const storeys = ruined ? 1 : (plan.storeys ?? storeysFor(lot, a));
    const roofKind: RoofKind = ruined ? 'none' : roofFor(lot, a, style);
    const colours = coloursFor(lot, style);
    const wallCol = glass ? new THREE.Color(0xd8f0f8) : vary(colours.wall, lot.seed, 1);
    const trimCol = vary(colours.trim, lot.seed, 4, 0.05);
    const roofCol = vary(colours.roof, lot.seed, 2, 0.2);

    // The building body (cells, lot-relative); the rest of the lot is yard.
    const bp = plan.body ?? { x: 0, y: 0, w: lot.w * 4, h: lot.h * 4 };
    const bx0 = ox + bp.x * CELL_M;
    const bx1 = bx0 + bp.w * CELL_M;
    const bz0 = oz + bp.y * CELL_M;
    const bz1 = bz0 + bp.h * CELL_M;
    const body: Span = { x0: bx0, x1: bx1, z0: bz0, z1: bz1 };
    const roofBase: Span = { x0: bx0 - 0.3, x1: bx1 + 0.3, z0: bz0 - 0.3, z1: bz1 + 0.3 };
    const top = S + H * storeys + 0.05; // roof base, 5 cm above the top walls

    const walls = new GeoBuilder();
    const glassB = new GeoBuilder();
    const trim = new GeoBuilder();
    const floor = new GeoBuilder();
    const tint = new GeoBuilder();
    const roof = new GeoBuilder();
    const upper = new GeoBuilder();
    const upperTrim = new GeoBuilder();
    const groundWalls = glass ? glassB : walls;
    const colliders: Box[] = [];
    const rect = (r: { x: number; y: number; w: number; h: number }, y0: number, y1: number): Box => ({
      minX: ox + r.x * CELL_M, maxX: ox + (r.x + r.w) * CELL_M,
      minZ: oz + r.y * CELL_M, maxZ: oz + (r.y + r.h) * CELL_M, minY: y0, maxY: y1,
    });

    // Foundation: plinth down to the lowest ground, slab on top (both under the body only; the yard shows the terrain).
    floor.addBox({ minX: bx0 + 0.1, maxX: bx1 - 0.1, minZ: bz0 + 0.1, maxZ: bz1 - 0.1, minY: lo - 0.5, maxY: S - 0.1 }, 0x6b6660);
    floor.addBox({ minX: bx0, maxX: bx1, minZ: bz0, maxZ: bz1, minY: S - 0.2, maxY: S }, vary(0x8a857c, lot.seed, 3, 0.08));
    for (const rm of plan.rooms) {
      tint.addQuadUp(ox + rm.x * CELL_M, oz + rm.y * CELL_M, ox + (rm.x + rm.w) * CELL_M, oz + (rm.y + rm.h) * CELL_M,
        S + 0.01, vary(ROOM_TINT[rm.kind] ?? 0x888888, lot.seed, 10 + rm.id, 0.06));
    }

    // Ground-floor walls (bottom embedded 2 cm in the slab; tops stop 5 cm under the roof).
    const wallRects = rectsOfKind(plan, Cell.Wall);
    const corner = (x0: number, x1: number, z0: number, z1: number): Box => ({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, minY: S - 0.02, maxY: S + H });
    if (open) {
      // Open pavilion: corner posts only (the plan's small wall pieces, else the body's corners).
      const posts = wallRects.filter((r) => r.w <= 2 && r.h <= 2).map((r) => rect(r, S - 0.02, S + H));
      const boxes = posts.length ? posts : [
        corner(bx0, bx0 + 0.5, bz0, bz0 + 0.5), corner(bx1 - 0.5, bx1, bz0, bz0 + 0.5),
        corner(bx0, bx0 + 0.5, bz1 - 0.5, bz1), corner(bx1 - 0.5, bx1, bz1 - 0.5, bz1),
      ];
      for (const b of boxes) { walls.addBox(b, wallCol); colliders.push(b); }
    } else if (ruined) {
      // Ruin: each wall cut into 1 m pieces of uneven height (ground floor only, no roof).
      let idx = 0;
      for (const r of wallRects) {
        const alongX = r.w >= r.h;
        const len = alongX ? r.w : r.h;
        for (let s = 0; s < len; s += 2) {
          const n = Math.min(2, len - s);
          const piece = alongX ? { x: r.x + s, y: r.y, w: n, h: r.h } : { x: r.x, y: r.y + s, w: r.w, h: n };
          const pieceTop = S + H * (0.25 + 0.75 * hash(lot.seed, 500 + idx++));
          const b = rect(piece, S - 0.02, pieceTop);
          walls.addBox(b, wallCol);
          colliders.push(b);
        }
      }
    } else {
      for (const r of wallRects) {
        const b = rect(r, S - 0.02, S + H);
        groundWalls.addBox(b, wallCol);
        colliders.push(b);
      }
    }

    // Doors: lintel over each opening; bigdoor adds jambs at the ends of the opening.
    const doorRects = open ? [] : rectsOfKind(plan, Cell.Door);
    for (const r of doorRects) {
      if (!ruined) trim.addBox(rect(r, S + 2.1, S + H), trimCol);
      if (has('bigdoor')) {
        const b = rect(r, S - 0.02, S + 2.1);
        if (r.w >= r.h) {
          trim.addBox({ ...b, maxX: b.minX + 0.25 }, trimCol);
          trim.addBox({ ...b, minX: b.maxX - 0.25 }, trimCol);
        } else {
          trim.addBox({ ...b, maxZ: b.minZ + 0.25 }, trimCol);
          trim.addBox({ ...b, minZ: b.maxZ - 0.25 }, trimCol);
        }
      }
    }
    // Windows: a sill (collides) and an upper trim; glass buildings draw the window as pale glass instead.
    for (const r of open ? [] : rectsOfKind(plan, Cell.Window)) {
      const sill = rect(r, S - 0.02, S + 0.9);
      if (glass) {
        glassB.addBox(rect(r, S - 0.02, S + H), wallCol);
      } else {
        trim.addBox(sill, trimCol);
        if (!ruined) trim.addBox(rect(r, S + 2.0, S + H), trimCol);
      }
      colliders.push(sill);
    }

    // Upper storeys: a closed shell over the body outline per storey, with a trim window band on each face.
    const hide: THREE.Object3D[] = [];
    if (!ruined) {
      for (let k = 1; k < storeys; k++) {
        const y0 = S + H * k + 0.05;
        const y1 = S + H * (k + 1);
        const shell: Box[] = [
          { minX: bx0, maxX: bx1, minZ: bz0, maxZ: bz0 + 0.5, minY: y0, maxY: y1 },
          { minX: bx0, maxX: bx1, minZ: bz1 - 0.5, maxZ: bz1, minY: y0, maxY: y1 },
          { minX: bx0, maxX: bx0 + 0.5, minZ: bz0 + 0.5, maxZ: bz1 - 0.5, minY: y0, maxY: y1 },
          { minX: bx1 - 0.5, maxX: bx1, minZ: bz0 + 0.5, maxZ: bz1 - 0.5, minY: y0, maxY: y1 },
        ];
        for (const b of shell) upper.addBox(b, wallCol);
        if (!glass) {
          // Band boxes stand 2 cm proud of the wall and sink 10 cm into it, so no face is coplanar with the wall.
          const by0 = y0 + H * 0.35;
          const by1 = y0 + H * 0.7;
          const e = 0.1;
          const d = 0.02;
          upperTrim.addBox({ minX: bx0 + 0.6, maxX: bx1 - 0.6, minZ: bz0 - d, maxZ: bz0 + e, minY: by0, maxY: by1 }, trimCol);
          upperTrim.addBox({ minX: bx0 + 0.6, maxX: bx1 - 0.6, minZ: bz1 - e, maxZ: bz1 + d, minY: by0, maxY: by1 }, trimCol);
          upperTrim.addBox({ minX: bx0 - d, maxX: bx0 + e, minZ: bz0 + 0.6, maxZ: bz1 - 0.6, minY: by0, maxY: by1 }, trimCol);
          upperTrim.addBox({ minX: bx1 - e, maxX: bx1 + d, minZ: bz0 + 0.6, maxZ: bz1 - 0.6, minY: by0, maxY: by1 }, trimCol);
        }
      }
    }

    // Roof: the shed slopes toward the door side when the door is on its across axis.
    const acrossZ = ridgeAlongX(roofBase);
    let lowAtC0 = true;
    if (acrossZ && (side === 0 || side === 2)) lowAtC0 = side === 0;
    if (!acrossZ && (side === 1 || side === 3)) lowAtC0 = side === 3;
    addRoof(roof, roofKind, roofBase, top, roofCol, lowAtC0);
    if (roofKind === 'gable') {
      const gh = roofRise(roofKind, roofBase);
      addGableEnd(groundWalls, roofBase, body, top, gh, true, wallCol);
      addGableEnd(groundWalls, roofBase, body, top, gh, false, wallCol);
    }
    if (roofKind === 'flat' && has('parapet')) {
      const y0 = top + 0.2; // starts inside the slab
      const y1 = top + 0.9;
      const i = 0.05; // inset from the slab edge, so no face is coplanar with it
      const t = 0.2;
      const px0 = roofBase.x0 + i; const px1 = roofBase.x1 - i;
      const pz0 = roofBase.z0 + i; const pz1 = roofBase.z1 - i;
      roof.addBox({ minX: px0, maxX: px1, minZ: pz0, maxZ: pz0 + t, minY: y0, maxY: y1 }, roofCol);
      roof.addBox({ minX: px0, maxX: px1, minZ: pz1 - t, maxZ: pz1, minY: y0, maxY: y1 }, roofCol);
      roof.addBox({ minX: px0, maxX: px0 + t, minZ: pz0 + t, maxZ: pz1 - t, minY: y0, maxY: y1 }, roofCol);
      roof.addBox({ minX: px1 - t, maxX: px1, minZ: pz0 + t, maxZ: pz1 - t, minY: y0, maxY: y1 }, roofCol);
    }
    if (has('chimney') && roofKind !== 'none') {
      // Brick stack near one end of the ridge, from just under the slab to 1 m above the roof's peak.
      const peak = top + roofRise(roofKind, roofBase);
      const f = spanFrame(roofBase);
      const stack = alongBox(roofBase, f.a1 - 0.8, f.a1 - 0.2, f.mid - 0.3, f.mid + 0.3, S - 0.1, peak + 1);
      roof.addBox(stack, 0x8c4a32);
      colliders.push({ ...stack, maxY: S + H }); // collider on the ground storey only
    }

    // Front side (from the lot's door side): porch, awning, and the yard's door gap.
    const axisX = side === 0 || side === 2;
    const edge = side === 0 ? bz0 : side === 1 ? bx1 : side === 2 ? bz1 : bx0;
    const sg = side === 0 || side === 3 ? -1 : 1;
    const [fa0, fa1] = axisX ? [bx0, bx1] : [bz0, bz1];
    const frontBox = (a0: number, a1: number, o0: number, o1: number, y0: number, y1: number): Box => {
      const p = edge + sg * o0;
      const q = edge + sg * o1;
      const lo2 = Math.min(p, q);
      const hi2 = Math.max(p, q);
      return axisX
        ? { minX: a0, maxX: a1, minZ: lo2, maxZ: hi2, minY: y0, maxY: y1 }
        : { minX: lo2, maxX: hi2, minZ: a0, maxZ: a1, minY: y0, maxY: y1 };
    };
    // The exterior door: the door rect nearest the front edge (mid front when there is none).
    let doorAt = (fa0 + fa1) / 2;
    let bestD = Infinity;
    for (const r of doorRects) {
      const cx = ox + (r.x + r.w / 2) * CELL_M;
      const cz = oz + (r.y + r.h / 2) * CELL_M;
      const d = Math.abs((axisX ? cz : cx) - edge);
      if (d < bestD) { bestD = d; doorAt = axisX ? cx : cz; }
    }
    if (has('porch')) {
      floor.addBox(frontBox(doorAt - 1, doorAt + 1, 0, 1.5, S - 0.15, S), 0x8a6a4a);
      for (const p0 of [doorAt - 0.95, doorAt + 0.8]) trim.addBox(frontBox(p0, p0 + 0.15, 1.3, 1.45, S - 0.1, S + 2.45), trimCol);
      trim.addBox(frontBox(doorAt - 1.1, doorAt + 1.1, 0, 1.5, S + 2.4, S + 2.55), trimCol);
    }
    if (has('awning')) {
      const Y = S + 2.6;
      const prof: [number, number][] = [[-0.1, Y + 0.1], [1.2, Y - 0.2], [1.2, Y - 0.3], [-0.1, Y]];
      addSolid(trim, extrude(prof, fa0 + 0.05, fa1 - 0.05,
        (u, v, t): V3 => (axisX ? [t, v, edge + sg * u] : [edge + sg * u, v, t])), trimCol);
    }

    // Yard props: picket fence round the lot (inset 25 cm, 2 m gap at the door), veggie beds on the far side.
    const placements: StaticPrefabPlacement[] = [];
    if (has('fence')) {
      const x0 = ox;
      const x1 = ox + wM;
      const z0 = oz;
      const z1 = oz + dM;
      const runs: { alongX: boolean; line: number; from: number; to: number; front: boolean }[] = [
        { alongX: true, line: z0 + 0.25, from: x0, to: x1, front: side === 0 },
        { alongX: false, line: x1 - 0.25, from: z0, to: z1, front: side === 1 },
        { alongX: true, line: z1 - 0.25, from: x0, to: x1, front: side === 2 },
        { alongX: false, line: x0 + 0.25, from: z0, to: z1, front: side === 3 },
      ];
      for (const run of runs) {
        for (let i = 0; i < run.to - run.from; i++) {
          const c = run.from + i + 0.5;
          if (run.front && bestD < Infinity && Math.abs(c - doorAt) < 1) continue;
          const x = run.alongX ? c : run.line;
          const z = run.alongX ? run.line : c;
          placements.push({ id: 'picket-fence', x, z, y: heightAt(x, z), yaw: run.alongX ? 0 : Math.PI / 2 });
        }
      }
    }
    if (has('garden')) {
      const depth = [bz0 - oz, ox + wM - bx1, oz + dM - bz1, bx0 - ox]; // yard depth per side (N E S W)
      const order = [(side + 2) % 4, (side + 1) % 4, (side + 3) % 4, side];
      const pick = order.find((s) => depth[s] >= 1.5);
      if (pick !== undefined) {
        const d = depth[pick];
        const alongX = pick === 0 || pick === 2;
        const a0 = alongX ? bx0 : bz0;
        const len = alongX ? bx1 - bx0 : bz1 - bz0;
        const count = Math.min(3, Math.max(1, Math.floor(len / 3)));
        const outC = pick === 0 ? bz0 - d / 2 : pick === 1 ? bx1 + d / 2 : pick === 2 ? bz1 + d / 2 : bx0 - d / 2;
        for (let i = 0; i < count; i++) {
          const t = a0 + ((i + 0.5) * len) / count;
          const x = alongX ? t : outC;
          const z = alongX ? outC : t;
          placements.push({ id: 'veggie-bed', x, z, y: heightAt(x, z) });
        }
      }
    }

    const group = new THREE.Group();
    group.name = `building-${lot.id}`;
    const roofMesh = meshOf(roof, roofMat, 'roof');
    const upperMesh = meshOf(upper, wallMat, 'upper');
    const upperTrimMesh = meshOf(upperTrim, trimMat, 'upperTrim');
    for (const m of [meshOf(walls, wallMat, 'walls'), meshOf(glassB, glassMat, 'glass'), meshOf(trim, trimMat, 'trim'),
      meshOf(floor, floorMat, 'floor'), meshOf(tint, tintMat, 'floorTint'), roofMesh, upperMesh, upperTrimMesh]) {
      if (m) group.add(m);
    }
    for (const m of [roofMesh, upperMesh, upperTrimMesh]) if (m) hide.push(m);
    let yard: THREE.Group | undefined;
    if (placements.length) {
      yard = buildStaticPrefabs(placements, { name: `yard-${lot.id}` });
      group.add(yard);
    }
    return { group, hide, footprint: { x0: roofBase.x0, z0: roofBase.z0, x1: roofBase.x1, z1: roofBase.z1 }, colliders, yard };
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
    return { group, hide: [], footprint: { x0: ox, z0: oz, x1: ox + W, z1: oz + D }, colliders };
  }

  function drop(id: number): void {
    const e = entries.get(id);
    if (!e) return;
    scene.remove(e.group);
    if (e.yard) disposeStaticBatch(e.yard);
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
        const f = e.footprint;
        const inside = center.x >= f.x0 && center.x <= f.x1 && center.z >= f.z0 && center.z <= f.z1;
        for (const o of e.hide) o.visible = !inside;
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
      for (const m of [wallMat, trimMat, floorMat, roofMat, tintMat, glassMat]) m.dispose();
      plans.clear();
      cache = [];
    },
  };
}
