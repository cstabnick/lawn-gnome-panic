// Rootwell University's thirteen buildings (E13 issue A11): the prefabs on their footprints with exact colliders, name
// plates beside the front doors, the Clod's pitch between its two grandstands, and the Dean's home at his lodge.
// FX14 B3: the Clod's lettered entrance, the dressed backs (window rows, coal chutes, bike sheds, bins, ivy) and the
// night lights (warm windows, a lit clock on Plumbob Hall).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LAYER, flatLayer } from '@lawn/depth';
import { getPrefab } from '@lawn/prefabs';
import { buildPieces, litWindow, textPlate, type HomePiece } from '../homes/pieces';
import { homeOf, registerHome } from '../homes/data';
import { nightGlowMat } from '../coast/nightLights';
import { heightAt } from '../terrain/terrain';
import type { Box } from '../types';
import { CAMPUS, CAMPUS_BUILDINGS, type CampusBuilding, type CampusBuildingId } from './types';

/** The prefabs are authored at half size. */
const SCALE = 2;
const PLATE_W = 2.4, PLATE_H = 0.8;
const PLATE_BG = 0x2b2a33, PLATE_FG = 0xefe3c8;
/** The plate sits this far right of the door (as seen from outside), on the front face. */
const PLATE_LATERAL = 2.8;
const LINE_W = 0.25;

/**
 * Where a name plate goes when the default (2.8 m right of the door, 2.2 m up) would sit on a wide door, a window or a
 * door surround (FX14 B3): `lat` metres right of the door centre, `y` metres up.
 */
const PLATE_AT: Partial<Record<CampusBuildingId, { lat?: number; y?: number }>> = {
  'long-shelf': { lat: 5.4 },            // clear of the double door (+-2.4) and the portico columns
  'tilth-hall': { lat: 4.9, y: 2.0 },    // clear of the wide double door (+-3.6) and the lower window row
  'trencher': { lat: 4.0 },              // clear of the double door (+-2.4)
  'heap-barn': { lat: 5.6 },             // clear of the sliding door (+-4) and its rail (+-4.4)
  'bodgers-shed': { lat: 6.4 },          // clear of the roller door (+-5)
  'bedstraw-house': { lat: 3.4, y: 1.45 }, // clear of the door surround (jambs to 2.0) and the lower window frames
  'wicket-lodge': { y: 1.45 },           // below the porter hatch
};

/** The world rectangle a building covers: w along x (and d along z) at yaw 0 or PI, swapped at +-PI/2. */
export function buildingFootprint(b: CampusBuilding): { minX: number; maxX: number; minZ: number; maxZ: number } {
  const turned = Math.abs(Math.sin(b.yaw)) > 0.5;
  const hx = (turned ? b.d : b.w) / 2, hz = (turned ? b.w : b.d) / 2;
  return { minX: b.x - hx, maxX: b.x + hx, minZ: b.z - hz, maxZ: b.z + hz };
}

// ---- Wall frames ----------------------------------------------------------------------------------------------------

export type Side = 'front' | 'back' | 'left' | 'right';

/** One outer wall: the point on its face midway along it, the way it faces, its length. */
export interface WallFace { x: number; z: number; yaw: number; len: number }

/** The wall of building `b` on `side` (front = the door side; right/left as seen from the front). */
export function wallFace(b: CampusBuilding, side: Side): WallFace {
  const yaw = b.yaw + (side === 'front' ? 0 : side === 'back' ? Math.PI : side === 'right' ? Math.PI / 2 : -Math.PI / 2);
  const ends = side === 'front' || side === 'back';
  const half = (ends ? b.d : b.w) / 2;
  return { x: b.x + Math.sin(yaw) * half, z: b.z + Math.cos(yaw) * half, yaw, len: ends ? b.w : b.d };
}

/** A point `t` metres along the wall (to the right as seen from outside) and `out` metres off its face. */
export function onWall(f: WallFace, t: number, out: number): { x: number; z: number } {
  return { x: f.x + Math.cos(f.yaw) * t + Math.sin(f.yaw) * out, z: f.z - Math.sin(f.yaw) * t + Math.cos(f.yaw) * out };
}

/** The building's own coordinates (lx along its front, lz out of its front, metres) in the world. */
function loc(b: CampusBuilding, lx: number, lz: number): { x: number; z: number } {
  return { x: b.x + Math.cos(b.yaw) * lx + Math.sin(b.yaw) * lz, z: b.z - Math.sin(b.yaw) * lx + Math.cos(b.yaw) * lz };
}

/** `s` runs along the wall in the building's own axes (lx on the front and back, lz on the sides); t runs as seen from outside. */
const alongT = (side: Side, s: number): number => (side === 'front' || side === 'left' ? s : -s);

// ---- The dressed backs ----------------------------------------------------------------------------------------------

/** `rootwell-window-row`: 9 m wide, 1.8 m tall, five panes named `window` at x -3.6..3.6 (y 0.875, z 0.07). */
const ROW_W = 9;
const ROW_PANES = [-3.6, -1.8, 0, 1.8, 3.6];
const PANE_W = 0.8, PANE_H = 1.3, PANE_Y = 0.875, PANE_Z = 0.07 + 0.02 + 0.02;
const ROW_OFF = 0.03;

interface BackDress {
  id: CampusBuildingId;
  side: Side;
  /** Window rows: [s, y] (centre along the wall, sill height). */
  rows?: ReadonlyArray<readonly [number, number]>;
  /** Coal chutes: [s, out] (out = distance of the chute's centre from the wall). */
  chutes?: ReadonlyArray<readonly [number, number]>;
  /** Bike sheds, back to the wall: [s]. */
  sheds?: ReadonlyArray<readonly [number]>;
  /** Ivy patches: [s, width, y0, y1]. */
  ivy?: ReadonlyArray<readonly [number, number, number, number]>;
}

const BACKS: readonly BackDress[] = [
  // North row, seen from the north (the dorm and the library carry plinths 0.1 m proud; their rows start above them).
  { id: 'long-shelf', side: 'back', rows: [[-12.5, 1.6], [-2, 1.6], [-12.5, 6], [-2, 6], [8.5, 6]], sheds: [[12]] },
  { id: 'plumbob-hall', side: 'back', rows: [[-7.5, 1.5], [7.5, 1.5], [-7.5, 5.5], [7.5, 5.5]], ivy: [[0, 4, 0.3, 8.6]] },
  { id: 'bedstraw-house', side: 'back', rows: [[-12.5, 2.6], [-1.5, 2.6], [-12.5, 6.6], [-1.5, 6.6], [9.5, 6.6]],
    sheds: [[10.5]], chutes: [[15.8, 0.6]], ivy: [[16.2, 3.2, 2.1, 10]] },
  { id: 'bodgers-shed', side: 'back', rows: [[-5.5, 2.4], [5.5, 2.4]] },
  // South row, seen from the Clod and the south road.
  { id: 'tilth-hall', side: 'back', rows: [[-12.5, 1.4], [0, 1.4], [12.5, 1.4], [-12.5, 5.8], [0, 5.8], [12.5, 5.8]], chutes: [[6.25, 0.5]] },
  { id: 'crucible-block', side: 'back', rows: [[-7.5, 1.4], [7.5, 1.4], [-7.5, 5.4], [7.5, 5.4]], ivy: [[0, 4.5, 0.3, 8.4]] },
  // East: the Heap Barn's back, and the Trencher's two long side walls (its own side window sits in the gap at the middle).
  { id: 'heap-barn', side: 'back', rows: [[-5.5, 2], [5.5, 2]] },
  { id: 'trencher', side: 'left', rows: [[6, 1.6], [-6, 1.6], [6, 5.8], [-6, 5.8]] },
  { id: 'trencher', side: 'right', rows: [[6, 1.6], [-6, 1.6], [6, 5.8], [-6, 5.8]] },
];

/** Loose things by a building's back: [prefab, lx, lz, yaw offset, lift, tint?] in the building's own axes. */
const EXTRAS: ReadonlyArray<{ id: CampusBuildingId; prefab: string; lx: number; lz: number; turn: number; lift?: number; tint?: number }> = [
  // The Trencher's kitchen door (local 6.6, -19.05, facing -z = east): bins and a crate stack beside the step.
  { id: 'trencher', prefab: 'gta-wheelie-bin', lx: 3.8, lz: -20.6, turn: Math.PI },
  { id: 'trencher', prefab: 'gta-wheelie-bin', lx: 4.9, lz: -20.7, turn: Math.PI + 0.12, tint: 0x2b2b2b },
  { id: 'trencher', prefab: 'gta-wheelie-bin', lx: 9.6, lz: -20.6, turn: Math.PI - 0.1, tint: 0x5a3c26 },
  { id: 'trencher', prefab: 'crate', lx: 11.4, lz: -12.7, turn: Math.PI },
  { id: 'trencher', prefab: 'crate', lx: 11.4, lz: -12.7, turn: Math.PI + 0.4, lift: 0.8 },
  { id: 'trencher', prefab: 'crate', lx: 12.4, lz: -12.8, turn: Math.PI - 0.2 },
  // The Heap Barn's back: barrels of the good mulch.
  { id: 'heap-barn', prefab: 'barrel', lx: -0.5, lz: -8.9, turn: 0 },
  { id: 'heap-barn', prefab: 'barrel', lx: 0.5, lz: -9.0, turn: 1 },
  // The Cloche's back: potting crates and a barrel, outside the glass.
  { id: 'cloche', prefab: 'crate', lx: 4.5, lz: -9.8, turn: Math.PI },
  { id: 'cloche', prefab: 'barrel', lx: -4, lz: -9.9, turn: 0 },
  { id: 'cloche', prefab: 'barrel', lx: -3.1, lz: -10.0, turn: 2 },
];

const byId = (id: CampusBuildingId): CampusBuilding => CAMPUS_BUILDINGS.find((b) => b.id === id)!;

/** The Clod: two grandstands (one prefab each) facing the pitch; the back of each faces out. */
const CLOD_STANDS = [{ z: -111, yaw: 0 }, { z: -79, yaw: Math.PI }] as const;
const CLOD_BACK = 4.6; // the grandstand's back wall face, metres from its centre (prefab z -2.30 x 2)
const CLOD_X = 1040;
const standBack = (i: 0 | 1): WallFace => {
  const s = CLOD_STANDS[i], yaw = s.yaw + Math.PI;
  return { x: CLOD_X + Math.sin(yaw) * CLOD_BACK, z: s.z + Math.cos(yaw) * CLOD_BACK, yaw, len: 50 };
};

/** Everything stood against the walls as prefabs: window rows, coal chutes, bike sheds, bins, crates, barrels, turnstile. */
export function campusDressing(): HomePiece[] {
  const out: HomePiece[] = [];
  for (const d of BACKS) {
    const b = byId(d.id);
    const f = wallFace(b, d.side);
    for (const [s, y] of d.rows ?? []) {
      const p = onWall(f, alongT(d.side, s), ROW_OFF);
      out.push({ prefab: 'rootwell-window-row', x: p.x, z: p.z, yaw: f.yaw, y, solid: false });
    }
    for (const [s, off] of d.chutes ?? []) {
      const p = onWall(f, alongT(d.side, s), off);
      out.push({ prefab: 'coal-chute', x: p.x, z: p.z, yaw: f.yaw, solid: false });
    }
    for (const [s] of d.sheds ?? []) {
      const p = onWall(f, alongT(d.side, s), 1.2);
      out.push({ prefab: 'bike-shed', x: p.x, z: p.z, yaw: f.yaw, solid: false });
    }
  }
  for (const e of EXTRAS) {
    const b = byId(e.id);
    const p = loc(b, e.lx, e.lz);
    const piece: HomePiece = { prefab: e.prefab, x: p.x, z: p.z, yaw: b.yaw + e.turn, solid: false };
    if (e.lift !== undefined) piece.y = e.lift;
    if (e.tint !== undefined) piece.tint = e.tint;
    out.push(piece);
  }
  // The Clod's turnstile stands just outside its dark gateway on the north stand's back.
  const n = onWall(standBack(0), 0, 0.85);
  out.push({ prefab: 'clod-turnstile', x: n.x, z: n.z, yaw: standBack(0).yaw, scale: TURNSTILE_SCALE, solid: false });
  return out;
}

const TURNSTILE_SCALE = 1.4;

/** A deterministic 0..1 hash of two integers (the ivy needs no random state). */
function hash2(i: number, j: number): number {
  let h = Math.imul(i + 374761393, 668265263) ^ Math.imul(j + 1274126177, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Ivy on a wall: leaves on a jittered grid (no two overlap, so none fight), denser near the ground. One mesh. */
function buildIvy(b: CampusBuilding, d: BackDress, [s, w, y0, y1]: readonly [number, number, number, number], seed: number): THREE.Mesh | null {
  const f = wallFace(b, d.side);
  const gy = heightAt(b.x, b.z);
  const cell = 0.55;
  const cols = Math.floor(w / cell), rowsN = Math.floor((y1 - y0) / cell);
  const greens = [0x3f6b32, 0x4d7a3a, 0x2f5a2c, 0x5b8a3e];
  const geos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rowsN; j++) {
      const frac = j / rowsN;
      if (hash2(seed + i, j) > 0.96 - 0.62 * frac * frac) continue;
      const jx = (hash2(i, seed + j) - 0.5) * 0.08, jy = (hash2(j, seed * 3 + i) - 0.5) * 0.08;
      const r = 0.19 + hash2(i * 7 + seed, j * 5) * 0.06;
      const t = alongT(d.side, s) + (i + 0.5 - cols / 2) * cell + jx;
      const p = onWall(f, t, 0.04);
      const g = new THREE.CircleGeometry(r, 7);
      g.rotateZ(hash2(i, j) * 6.28);
      g.rotateY(f.yaw);
      g.translate(p.x, gy + y0 + (j + 0.5) * cell + jy, p.z);
      const col = new THREE.Color(greens[Math.floor(hash2(j + seed, i * 11) * greens.length) % greens.length]);
      const n = g.getAttribute('position').count;
      const arr = new Float32Array(n * 3);
      for (let k = 0; k < n; k++) { arr[k * 3] = col.r; arr[k * 3 + 1] = col.g; arr[k * 3 + 2] = col.b; }
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      geos.push(g);
    }
  }
  const merged = geos.length ? mergeGeometries(geos, false) : null;
  if (!merged) return null;
  const mesh = new THREE.Mesh(merged, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.name = `rootwell-ivy:${b.id}`;
  return mesh;
}

// ---- Night windows --------------------------------------------------------------------------------------------------

/** A glowing pane in world space: centre, size, facing yaw. */
interface Pane { x: number; y: number; z: number; w: number; h: number; yaw: number }

/** The panes named `window` on a building's prefab, in world space (0.02 m in front of the glass). */
function prefabPanes(b: CampusBuilding): Pane[] {
  const def = getPrefab(b.prefab);
  if (!def) return [];
  const gy = heightAt(b.x, b.z) - 0.03; // planPieces stands a building 0.03 m into the ground
  const out: Pane[] = [];
  for (const part of def.parts) {
    if (part.name !== 'window' || part.s !== 'box') continue;
    const [px, py, pz] = part.at ?? [0, 0, 0];
    const lz = (pz + part.d[2] / 2) * SCALE + 0.02;
    for (const sx of part.mirror ? [1, -1] : [1]) {
      const p = loc(b, px * sx * SCALE, lz);
      out.push({ x: p.x, y: gy + py * SCALE, z: p.z, w: part.d[0] * SCALE, h: part.d[1] * SCALE, yaw: b.yaw });
    }
  }
  return out;
}

/** The five lit panes of a window-row piece. */
function rowPanes(r: HomePiece): Pane[] {
  const gy = heightAt(r.x, r.z);
  const c = Math.cos(r.yaw), sn = Math.sin(r.yaw);
  return ROW_PANES.map((px) => ({
    x: r.x + c * px + sn * PANE_Z, y: gy + (r.y ?? 0) + PANE_Y, z: r.z - sn * px + c * PANE_Z,
    w: PANE_W, h: PANE_H, yaw: r.yaw,
  }));
}

/** One mesh (one draw call) over every pane, sharing a litWindow material (dark glass by day, warm at night). */
function litPanesMesh(panes: readonly Pane[], mat: THREE.Material, name: string): THREE.Mesh | null {
  const geos = panes.map((p) => {
    const g = new THREE.PlaneGeometry(p.w, p.h);
    g.rotateY(p.yaw);
    g.translate(p.x, p.y, p.z);
    return g;
  });
  const merged = geos.length ? mergeGeometries(geos, false) : null;
  if (!merged) return null;
  const mesh = new THREE.Mesh(merged, mat);
  mesh.name = name;
  return mesh;
}

/** The nearest building (by id) to a world point: which building a row's panes belong to. */
function owner(x: number, z: number): CampusBuildingId {
  let best: CampusBuildingId = 'long-shelf', bestD = Infinity;
  for (const b of CAMPUS_BUILDINGS) {
    const f = buildingFootprint(b);
    const dx = Math.max(f.minX - x, 0, x - f.maxX), dz = Math.max(f.minZ - z, 0, z - f.maxZ);
    const dd = Math.hypot(dx, dz);
    if (dd < bestD) { bestD = dd; best = b.id; }
  }
  return best;
}

// ---- The pitch ------------------------------------------------------------------------------------------------------

/** A flat rectangle or ring lying on the ground, on the marking layer (white lines on the pitch). */
function flatLine(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  return m;
}

/** The Clod's pitch: green grass on the area layer, white lines on the marking layer, lying on the ground. */
function buildPitch(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'the-clod-pitch';
  const { x: cx, z: cz } = CAMPUS.pitch;
  const gy = heightAt(cx, cz);
  const minX = 1013, maxX = 1067, minZ = -104, maxZ = -86;
  const grass = flatLayer(new THREE.MeshLambertMaterial({ color: 0x4f9a3c }), LAYER.area);
  g.add(flatLine(new THREE.PlaneGeometry(maxX - minX, maxZ - minZ), grass, cx, gy + 0.03, cz));
  const white = flatLayer(new THREE.MeshBasicMaterial({ color: 0xf4f4ec, side: THREE.DoubleSide }), LAYER.marking);
  const ly = gy + 0.05;
  g.add(flatLine(new THREE.PlaneGeometry(maxX - minX, LINE_W), white, cx, ly, minZ + LINE_W));
  g.add(flatLine(new THREE.PlaneGeometry(maxX - minX, LINE_W), white, cx, ly, maxZ - LINE_W));
  g.add(flatLine(new THREE.PlaneGeometry(LINE_W, maxZ - minZ), white, minX + LINE_W, ly, cz));
  g.add(flatLine(new THREE.PlaneGeometry(LINE_W, maxZ - minZ), white, maxX - LINE_W, ly, cz));
  g.add(flatLine(new THREE.PlaneGeometry(LINE_W, maxZ - minZ), white, cx, ly, cz));
  g.add(flatLine(new THREE.RingGeometry(3.8, 4.05, 48), white, cx, ly, cz));
  return g;
}

// ---- The Clod's entrance --------------------------------------------------------------------------------------------

/** A plate that remembers its text (tests read it back; the canvas is not there without a DOM). */
function plate(text: string, x: number, y: number, z: number, yaw: number, opts: Parameters<typeof textPlate>[5], name?: string): THREE.Mesh {
  const m = textPlate(text, x, y, z, yaw, opts);
  m.userData.text = text;
  if (name) m.name = name;
  return m;
}

/** The pale stone back of the north stand (letters on the fascia, the turnstile, two posters, two ticket hatches) and posters on the south one. */
function buildClodFronts(group: THREE.Group): void {
  const gy = heightAt(CLOD_X, CLOD_STANDS[0].z);
  const north = standBack(0), south = standBack(1);
  const INK = 0x2a2623, PAPER = 0xf2ead8;
  const at = (f: WallFace, t: number, out: number) => onWall(f, t, out);

  // THE CLOD, in dark ink on the pale fascia band (world 20 x 1 m at y 5.0, face 0.1 m off the wall).
  const fa = at(north, 0, 0.12);
  group.add(plate('THE CLOD', fa.x, gy + 5.0, fa.z, north.yaw, { w: 10, h: 0.9, bg: 0xe8dfc8, fg: INK }, 'clod-fascia'));

  // The IN plate on the turnstile frame (prefab in-plate 0.5 x 0.22 at (0, 1.85), front face z 0.12).
  const tp = at(north, 0, 0.85 + 0.12 * TURNSTILE_SCALE + 0.02);
  group.add(plate('IN', tp.x, gy + 1.85 * TURNSTILE_SCALE, tp.z, north.yaw,
    { w: 0.5 * TURNSTILE_SCALE, h: 0.22 * TURNSTILE_SCALE, bg: 0xf4f4ec, fg: INK }, 'clod-in-plate'));

  // Posters on the poster panels (world 2.0 x 2.8 at x +-6.2, y 2.6, paper face 0.14 m off the wall).
  const posters: Array<[WallFace, number, string, number]> = [
    [north, 6.2, 'ROOTWELL\nv. THE ANTS\nPOSTPONED\n(RENT)', 0x5a2a22],
    [north, -6.2, 'HOME FIXTURES\nWHEN IT IS DRY\n(IT IS NEVER DRY)', 0x23303f],
    [south, 6.2, 'NO BALL GAMES\nON THE PITCH\n(IT IS A PITCH)', 0x23303f],
    [south, -6.2, 'LOST: ONE BALL\nSEE THE GROUNDSMAN\n(HE HAS IT)', 0x5a2a22],
  ];
  for (const [f, t, text, fg] of posters) {
    const p = at(f, t, 0.16);
    group.add(plate(text, p.x, gy + 2.6, p.z, f.yaw, { w: 1.8, h: 2.5, bg: PAPER, fg }, 'clod-poster'));
  }

  // The ticket hatches (opening 2.0 x 1.4 at x +-12.5, y 2.6, sill at y 1.7..1.9): a plate on the wall under each sill.
  const hatches: Array<[number, string]> = [
    [12.5, 'TICKETS\nONE ACORN\nOR A GOOD EXCUSE'],
    [-12.5, 'ENQUIRIES\nPLEASE QUEUE AT\nTHE OTHER WINDOW'],
  ];
  for (const [t, text] of hatches) {
    const p = at(north, t, 0.04);
    group.add(plate(text, p.x, gy + 1.2, p.z, north.yaw, { w: 2.0, h: 0.9, bg: 0x2b2a33, fg: 0xefe3c8 }, 'clod-hatch-plate'));
  }
}

/** Stand every CAMPUS_BUILDINGS prefab, push its colliders into `boxes`, add name plates and the Clod's pitch. */
export function buildCampusBuildings(scene: THREE.Scene, boxes: Box[]): void {
  const group = new THREE.Group();
  group.name = 'rootwell-buildings';
  scene.add(group);

  const pieces: HomePiece[] = [];
  for (const b of CAMPUS_BUILDINGS) {
    if (b.id === 'the-clod') continue;
    pieces.push({ prefab: b.prefab, x: b.x, z: b.z, yaw: b.yaw, scale: SCALE, solid: false });
    boxes.push({ ...buildingFootprint(b), h: heightAt(b.x, b.z) + b.h });
  }

  // The Clod: two grandstands facing the pitch and a corner flag at each corner. The north stand's back is its entrance.
  const clod = CAMPUS_BUILDINGS.find((b) => b.id === 'the-clod');
  if (clod) {
    const cy = heightAt(clod.x, clod.z);
    for (const s of CLOD_STANDS) pieces.push({ prefab: clod.prefab, x: clod.x, z: s.z, yaw: s.yaw, scale: SCALE, solid: false });
    for (const [x, z] of [[1013, -104], [1067, -104], [1013, -86], [1067, -86]] as const) {
      pieces.push({ prefab: 'slalom-flag', x, z, yaw: 0, solid: false });
    }
    boxes.push({ minX: 1015, maxX: 1065, minZ: -115.6, maxZ: -107, h: cy + 8 });
    boxes.push({ minX: 1015, maxX: 1065, minZ: -83, maxZ: -74.4, h: cy + 8 });
    buildClodFronts(group);
  }

  const dressing = campusDressing();
  pieces.push(...dressing);
  buildPieces(scene, pieces, 'rootwell-buildings');

  // Ivy on three walls.
  let seed = 3;
  for (const d of BACKS) {
    for (const patch of d.ivy ?? []) {
      const ivy = buildIvy(byId(d.id), d, patch, seed);
      seed += 17;
      if (ivy) group.add(ivy);
    }
  }

  // Name plates beside every front door (the Clod has its fascia instead).
  for (const b of CAMPUS_BUILDINGS) {
    if (b.id === 'the-clod') continue;
    const sn = Math.sin(b.yaw), cs = Math.cos(b.yaw);
    const front = b.d / 2 + 0.25; // the half-size prefabs' doors and trim stand 0.06-0.08 off the wall
    const at = PLATE_AT[b.id];
    const lat = at?.lat ?? PLATE_LATERAL;
    const x = b.x + sn * front + cs * lat;
    const z = b.z + cs * front - sn * lat;
    const text = `${b.name.toUpperCase()}\n${b.role.toUpperCase()}`;
    const p = textPlate(text, x, heightAt(b.x, b.z) + (at?.y ?? 2.2), z, b.yaw, { w: PLATE_W, h: PLATE_H, bg: PLATE_BG, fg: PLATE_FG });
    p.userData.text = text;
    group.add(p);
  }

  group.add(buildPitch());

  // Night: warm windows (one merged mesh per building, one shared litWindow material) and Plumbob Hall's clock.
  const glass = litWindow(0, -1000, 0, 0).material as THREE.Material;
  const panes = new Map<CampusBuildingId, Pane[]>();
  for (const id of ['bedstraw-house', 'long-shelf'] as const) panes.set(id, prefabPanes(byId(id)));
  for (const r of dressing) {
    if (r.prefab !== 'rootwell-window-row') continue;
    const id = owner(r.x, r.z);
    (panes.get(id) ?? panes.set(id, []).get(id)!).push(...rowPanes(r));
  }
  for (const [id, list] of panes) {
    const m = litPanesMesh(list, glass, `rootwell-lit-windows:${id}`);
    if (m) group.add(m);
  }
  const hall = byId('plumbob-hall');
  const clockAt = loc(hall, 0, 12.2 + 0.04 + 0.02);
  const clock = new THREE.Mesh(new THREE.CircleGeometry(1.36, 24), nightGlowMat(0xfff1c0, 2.2));
  clock.position.set(clockAt.x, heightAt(hall.x, hall.z) - 0.03 + 3.9 * SCALE, clockAt.z);
  clock.rotation.y = hall.yaw;
  clock.name = 'plumbob-clock-light';
  group.add(clock);

  // The Dean's home is his lodge's front door.
  const lodge = CAMPUS_BUILDINGS.find((b) => b.id === 'deans-lodge');
  const home = homeOf('lovage');
  if (lodge && home) registerHome({ ...home, door: [lodge.door.x, lodge.door.z, lodge.door.yaw] });
}
