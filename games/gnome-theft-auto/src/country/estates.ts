// Thorne Even-Estates' three Levelright building sites (E16 B1): hoardings with a gate, identical empty show-homes, the
// half-built house in scaffolding, the bucket crane, the materials yard, the site caravan and the sign at the gate.
// Everything is placed from EVEN_ESTATES (world coordinates). Each site is built into groups that follow the story
// stage (FX07 D2, see the bottom of this file): survey (pegs and string), build (hoarding, gate, sign, crane, half-built
// house, yard, mud floor, joke boards), homes (the show-homes), cancelled (ending A) and caravan (always).
// One culled static batch per group per site.
import * as THREE from 'three';
import { flatLayer, LAYER } from '@lawn/depth';
import type { StaticPrefabPlacement } from '@lawn/prefabs';
import { buildStaticCells } from '../engine/cull';
import { buildPieces, litWindow, planPieces, textPlate, type HomePiece } from '../homes/pieces';
import { heightAt } from '../terrain/terrain';
import type { Box } from '../types';
import { E, EVEN_ESTATES, estateLocal, type EstateSite, type Footprint } from './types';

const PANEL = 4;          // hoarding panel length (site-hoarding is 4 m along its local x)
const GATE_W = 8;         // the gap in the hoarding, centred on the gate
const HOARD_H = 2.4;
const WALL = 0.3;         // hoarding collider thickness
const HOME_H = 4.75;
const BEIGE_SIGN = 0xd9c8a5;
const INK = 0x2b2116;

/** World point of a local (lx, lz) inside a footprint turned by its yaw. */
function rot(f: { x: number; z: number; yaw: number }, lx: number, lz: number): { x: number; z: number } {
  const c = Math.cos(f.yaw), sn = Math.sin(f.yaw);
  return { x: f.x + lx * c + lz * sn, z: f.z - lx * sn + lz * c };
}

/** Axis-aligned box around a centre and half sizes. */
function boxAt(x: number, z: number, hw: number, hd: number, h: number): Box {
  // h is a height above the ground; Box.h is the top in world y.
  return { minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd, h: heightAt(x, z) + h };
}

/** A footprint's own box (w along x, d along z in world terms). */
function footBox(f: Footprint, h: number): Box {
  return boxAt(f.x, f.z, f.w / 2, f.d / 2, h);
}

interface Side {
  /** 'z': a side along world x at z = at; 'x': a side along world z at x = at. */
  axis: 'x' | 'z';
  at: number;
  from: number;
  to: number;
  /** Outward normal. */
  nx: number;
  nz: number;
  /** Panel yaw: runs along the side. */
  yaw: number;
}

function sidesOf(s: EstateSite): Side[] {
  const r = s.hoarding;
  return [
    { axis: 'z', at: r.minZ, from: r.minX, to: r.maxX, nx: 0, nz: -1, yaw: 0 },
    { axis: 'z', at: r.maxZ, from: r.minX, to: r.maxX, nx: 0, nz: 1, yaw: 0 },
    { axis: 'x', at: r.minX, from: r.minZ, to: r.maxZ, nx: -1, nz: 0, yaw: E },
    { axis: 'x', at: r.maxX, from: r.minZ, to: r.maxZ, nx: 1, nz: 0, yaw: E },
  ];
}

const sidePoint = (sd: Side, t: number): { x: number; z: number } =>
  sd.axis === 'z' ? { x: sd.from + t, z: sd.at } : { x: sd.at, z: sd.from + t };

/** Hoarding panels and their colliders on the four sides, with the gap at the gate. Returns the gate's side and offset. */
function addHoarding(s: EstateSite, pieces: HomePiece[], boxes: Box[]): { side: Side; t: number } {
  const sides = sidesOf(s);
  const gateDist = (sd: Side): number => (sd.axis === 'z' ? Math.abs(s.gate.z - sd.at) : Math.abs(s.gate.x - sd.at));
  const gateSide = sides.reduce((a, b) => (gateDist(b) < gateDist(a) ? b : a));
  const gateT = (gateSide.axis === 'z' ? s.gate.x : s.gate.z) - gateSide.from;

  for (const sd of sides) {
    const len = sd.to - sd.from;
    const spans: [number, number][] = sd === gateSide
      ? [[0, gateT - GATE_W / 2], [gateT + GATE_W / 2, len]]
      : [[0, len]];
    for (const [a, b] of spans) {
      const n = Math.max(1, Math.round((b - a) / PANEL));
      const pl = (b - a) / n;
      for (let i = 0; i < n; i++) {
        const p = sidePoint(sd, a + (i + 0.5) * pl);
        pieces.push({ prefab: 'site-hoarding', x: p.x, z: p.z, yaw: sd.yaw, size: pl, solid: false });
      }
      // One thin collider per side segment.
      const p0 = sidePoint(sd, a), p1 = sidePoint(sd, b);
      boxes.push({
        minX: Math.min(p0.x, p1.x) - (sd.axis === 'x' ? WALL / 2 : 0),
        maxX: Math.max(p0.x, p1.x) + (sd.axis === 'x' ? WALL / 2 : 0),
        minZ: Math.min(p0.z, p1.z) - (sd.axis === 'z' ? WALL / 2 : 0),
        maxZ: Math.max(p0.z, p1.z) + (sd.axis === 'z' ? WALL / 2 : 0),
        h: heightAt((p0.x + p1.x) / 2, (p0.z + p1.z) / 2) + HOARD_H,
      });
    }
  }
  const g = sidePoint(gateSide, gateT);
  pieces.push({ prefab: 'site-hoarding-gate', x: g.x, z: g.z, yaw: gateSide.yaw, solid: false });
  return { side: gateSide, t: gateT };
}

/** The gate's side of the hoarding and the gate's offset along it. */
function gateOf(s: EstateSite): { side: Side; t: number } {
  const sides = sidesOf(s);
  const gateDist = (sd: Side): number => (sd.axis === 'z' ? Math.abs(s.gate.z - sd.at) : Math.abs(s.gate.x - sd.at));
  const side = sides.reduce((a, b) => (gateDist(b) < gateDist(a) ? b : a));
  return { side, t: (side.axis === 'z' ? s.gate.x : s.gate.z) - side.from };
}

/** A tall thin post as plain architecture. */
function post(scene: THREE.Object3D, x: number, z: number, h: number): void {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, h, 0.12), new THREE.MeshLambertMaterial({ color: 0x6b5a45 }));
  m.position.set(x, heightAt(x, z) + h / 2, z);
  m.name = 'estate-sign-post';
  scene.add(m);
}

/** Where the sign board by the gate stands (5 m outside, 4 m along), and the way it faces. */
function signSpotOf(gate: { side: Side; t: number }): { x: number; z: number; yaw: number; nx: number; nz: number } {
  const sd = gate.side;
  const along = sd.from + gate.t + 4;
  const x = sd.axis === 'z' ? along : sd.at + sd.nx * 5;
  const z = sd.axis === 'z' ? sd.at + sd.nz * 5 : along;
  return { x, z, yaw: Math.atan2(sd.nx, sd.nz), nx: sd.nx, nz: sd.nz };
}

/** The sign board outside the gate: 3 m x 1.6 m on two posts, facing out of the gate. */
function addSign(g: THREE.Object3D, s: EstateSite, gate: { side: Side; t: number }): void {
  const p = signSpotOf(gate);
  const sd = gate.side;
  const ax = sd.axis === 'z' ? 1.3 : 0, az = sd.axis === 'z' ? 0 : 1.3;
  post(g, p.x - ax, p.z - az, 2.8);
  post(g, p.x + ax, p.z + az, 2.8);
  g.add(textPlate(`THORNE EVEN-ESTATES\n${s.name}\nCOMING SOON: SAMENESS`,
    p.x + p.nx * 0.1, heightAt(p.x, p.z) + 2.0, p.z + p.nz * 0.1, p.yaw,
    { w: 3, h: 1.6, bg: BEIGE_SIGN, fg: INK }));
}

/** A `plot-board` prefab at the gate's sign spot with `text` printed on its face (survey and cancelled stages). */
function addPlotBoard(g: THREE.Object3D, gate: { side: Side; t: number }, text: string, name: string): void {
  const p = signSpotOf(gate);
  const piece: HomePiece = { prefab: 'plot-board', x: p.x, z: p.z, yaw: p.yaw, solid: false };
  const base = planPieces([piece]).placements[0]?.y ?? heightAt(p.x, p.z);
  buildPieces(g as unknown as THREE.Scene, [piece], name);
  g.add(textPlate(text, p.x + Math.sin(p.yaw) * 0.06, base + 2.0, p.z + Math.cos(p.yaw) * 0.06, p.yaw,
    { w: 2.84, h: 1.5, bg: BEIGE_SIGN, fg: INK }));
}

/** Mud and gravel floor across the whole inside of the hoarding (a flat area-layer plane). */
function addMudFloor(g: THREE.Object3D, s: EstateSite): void {
  const r = s.hoarding;
  const cx = (r.minX + r.maxX) / 2, cz = (r.minZ + r.maxZ) / 2;
  const mat = flatLayer(new THREE.MeshLambertMaterial({ color: 0x9c8660 }), LAYER.area);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r.maxX - r.minX, r.maxZ - r.minZ), mat);
  m.rotation.x = -Math.PI / 2;
  // Low (1.5 cm): yard props stand 3-7 cm up, and the draw layer keeps it off the terrain.
  m.position.set(cx, heightAt(cx, cz) + 0.015, cz);
  m.name = 'estate-dirt';
  g.add(m);
}

// One joke board about every 15 m on the OUTER face of the hoarding (G1#9). Plates go 12 cm out from the panel line.
const JOKES: readonly { text: string; w: number; h: number }[] = [
  { text: 'MIND THE HOUSES', w: 2.2, h: 0.7 },
  { text: 'PLEASE DO NOT MOVE\nTHE HOUSES', w: 2.4, h: 1.0 },
  { text: 'ALL HOMES IDENTICAL', w: 2.4, h: 0.7 },
  { text: 'COMING SOON:\nSAMENESS', w: 2.2, h: 1.0 },
  { text: 'NOW BUILDING:\nTHE SAME AGAIN', w: 2.4, h: 1.0 },
  { text: 'THIS FENCE IS LEVEL.\nASK IT.', w: 2.4, h: 1.0 },
  { text: 'DEFINITELY\nNOT A HOLE', w: 2.2, h: 1.0 },
  { text: 'HARD HATS REQUIRED.\nSOFT OPINIONS WELCOME', w: 2.8, h: 1.0 },
  { text: 'BEIGE GOES\nWITH EVERYTHING', w: 2.4, h: 1.0 },
];

function addJokeBoards(g: THREE.Object3D, s: EstateSite, siteIndex: number, gateSide: Side): void {
  let k = siteIndex * 3;
  for (const sd of sidesOf(s)) {
    const len = sd.to - sd.from;
    for (const p of [-16, 0, 16]) {
      if (p === 0 && sd === gateSide) continue; // the gate gap
      const j = JOKES[k++ % JOKES.length];
      const at = sidePoint(sd, len / 2 + p);
      const x = at.x + sd.nx * 0.12, z = at.z + sd.nz * 0.12;
      g.add(textPlate(j.text, x, heightAt(x, z) + 1.6, z, Math.atan2(sd.nx, sd.nz), { w: j.w, h: j.h, bg: BEIGE_SIGN, fg: INK }));
    }
  }
}

/** Show-homes: the same window lit and the same number on every door. Returns the lit windows (one per home). */
function addHomes(g: THREE.Group, s: EstateSite, pieces: HomePiece[], boxes: Box[]): THREE.Mesh[] {
  const lit: THREE.Mesh[] = [];
  for (const h of s.homes) {
    pieces.push({ prefab: 'even-show-home', x: h.x, z: h.z, yaw: h.yaw, solid: false });
    boxes.push(footBox(h, HOME_H));
    const door = rot(h, 0, 3.57);
    const ground = heightAt(h.x, h.z);
    g.add(textPlate('1', door.x, ground + 1.7, door.z, h.yaw, { w: 0.4, h: 0.3, bg: 0xefe3c8, fg: INK }));
    const win = rot(h, 2.2, 3.565);
    const w = litWindow(win.x, ground + 2.4, win.z, h.yaw, 1.3, 1.2);
    lit.push(w);
    g.add(w);
  }
  return lit;
}

/** The half-built house: prefab, four scaffold bays outside it, and four corner posts as its only colliders. */
function addHalfBuilt(s: EstateSite, pieces: HomePiece[], boxes: Box[], scaffold = true): void {
  const hb = s.halfBuilt;
  pieces.push({ prefab: 'even-half-built', x: hb.x, z: hb.z, yaw: hb.yaw, solid: false });
  if (scaffold) {
    for (const [lx, lz, yaw] of [[0, -5, hb.yaw], [0, 5, hb.yaw], [-5, 0, hb.yaw + E], [5, 0, hb.yaw + E]] as const) {
      const p = rot(hb, lx, lz);
      pieces.push({ prefab: 'tower-scaffold', x: p.x, z: p.z, yaw, solid: false });
    }
  }
  for (const [lx, lz] of [[-3.7, -3.7], [3.7, -3.7], [-3.7, 3.7], [3.7, 3.7]]) {
    const p = rot(hb, lx, lz);
    boxes.push(boxAt(p.x, p.z, 0.3, 0.3, 4));
  }
}

/** The bucket crane: footing collider; its jib points over the half-built house. */
function addCrane(s: EstateSite, pieces: HomePiece[], boxes: Box[]): void {
  const c = s.crane;
  const hb = s.halfBuilt;
  const yaw = Math.atan2(hb.x - c.x, hb.z - c.z);
  pieces.push({ prefab: 'bucket-crane', x: c.x, z: c.z, yaw, solid: false });
  boxes.push(boxAt(c.x, c.z, 1.5, 1.5, 14));
}

/** The materials yard (10 x 8): mixer, two pallets, girders, three cones, and a portaloo at a corner. */
function addYard(s: EstateSite, pieces: HomePiece[]): void {
  const y = s.yard;
  const at = (id: string, lx: number, lz: number): void => {
    const p = rot(y, lx, lz);
    pieces.push({ prefab: id, x: p.x, z: p.z, yaw: y.yaw });
  };
  at('site-portaloo', -3.8, -2.8);
  at('site-cement-mixer', -1.0, -2.2);
  at('clay-brick-pallet', 1.5, -2.6);
  at('clay-brick-pallet', 1.5, 1.2);
  at('mushroom-girder-stack', -1.0, 2.2);
  at('site-cone', 4.2, -3.5);
  at('site-cone', 4.2, 3.5);
  at('site-cone', -4.3, 3.8);
}

/** The site caravan: its footprint (3 x 6 in world terms) is the collider. */
function addCaravan(s: EstateSite, pieces: HomePiece[], boxes: Box[]): void {
  const c = s.caravan;
  pieces.push({ prefab: 'caravan', x: c.x, z: c.z, yaw: c.yaw, solid: false });
  boxes.push(footBox(c, 2.6));
}

/** Hoardings, gate, sign, crane, half-built house, yard, mud floor and the outer joke boards. Returns the colliders. */
function buildBuild(g: THREE.Group, s: EstateSite, i: number): Box[] {
  const pieces: HomePiece[] = [];
  const boxes: Box[] = [];
  const gate = addHoarding(s, pieces, boxes);
  addHalfBuilt(s, pieces, boxes);
  addCrane(s, pieces, boxes);
  addYard(s, pieces);
  boxes.push(...buildPieces(g as unknown as THREE.Scene, pieces, 'estate-build-' + s.id));
  addMudFloor(g, s);
  addSign(g, s, gate);
  addJokeBoards(g, s, i, gate.side);
  return boxes;
}

// ---- survey stage: pegs, string lines, a tripod, PLOT ACQUIRED -------------------------------------------------------

/** String lines round a square plot of half size `half` centred on (cx, cz): two 4 m lines per side (8 m sides). */
function plotLines(pieces: HomePiece[], cx: number, cz: number, half: number): void {
  for (const o of [-2, 2]) {
    pieces.push({ prefab: 'survey-string-line', x: cx + o, z: cz - half, yaw: 0, solid: false });
    pieces.push({ prefab: 'survey-string-line', x: cx + o, z: cz + half, yaw: 0, solid: false });
    pieces.push({ prefab: 'survey-string-line', x: cx - half, z: cz + o, yaw: E, solid: false });
    pieces.push({ prefab: 'survey-string-line', x: cx + half, z: cz + o, yaw: E, solid: false });
  }
  pieces.push({ prefab: 'survey-peg', x: cx, z: cz, yaw: 0, solid: false });
}

function buildSurvey(g: THREE.Group, s: EstateSite, gate: { side: Side; t: number }): void {
  const pieces: HomePiece[] = [];
  // The site edge: a dashed line of 4 m strings every 8 m, none across the gate lane.
  for (const sd of sidesOf(s)) {
    const len = sd.to - sd.from;
    for (let a = 2; a < len - 1; a += 8) {
      if (sd === gate.side && Math.abs(a - gate.t) < GATE_W / 2 + 2) continue;
      const p = sidePoint(sd, a);
      pieces.push({ prefab: 'survey-string-line', x: p.x, z: p.z, yaw: sd.yaw, solid: false });
    }
  }
  for (const h of s.homes) plotLines(pieces, h.x, h.z, 4);
  plotLines(pieces, s.halfBuilt.x, s.halfBuilt.z, 5);
  for (const [lx, lz] of [[-5, -4], [5, -4], [-5, 4], [5, 4]]) {
    const p = rot(s.yard, lx, lz);
    pieces.push({ prefab: 'survey-peg', x: p.x, z: p.z, yaw: 0, solid: false });
  }
  const t = estateLocal(s, -10, 8);
  const home = s.homes[0];
  pieces.push({ prefab: 'survey-tripod', x: t.x, z: t.z, yaw: Math.atan2(home.x - t.x, home.z - t.z), solid: false });
  buildPieces(g as unknown as THREE.Scene, pieces, 'estate-survey-' + s.id);
  addPlotBoard(g, gate, 'THORNE EVEN-ESTATES\nPLOT ACQUIRED\nPLEASE KEEP OFF THE FUTURE', 'estate-survey-board-' + s.id);
}

// ---- cancelled (ending A): flowers, fallen hoarding, the SAMENESS: CANCELLED board ------------------------------------

function buildCancelled(g: THREE.Group, s: EstateSite, gate: { side: Side; t: number }): Box[] {
  const boxes: Box[] = [];
  const pieces: HomePiece[] = [];
  // The gate stays, open as ever; the hoarding does not.
  const gp = sidePoint(gate.side, gate.t);
  pieces.push({ prefab: 'site-hoarding-gate', x: gp.x, z: gp.z, yaw: gate.side.yaw, solid: false });
  addHalfBuilt(s, pieces, boxes, false);
  // The yard stays, with its cones, and the wildflowers come up through it.
  const y = s.yard;
  const at = (id: string, lx: number, lz: number, o: Partial<HomePiece> = {}): void => {
    const p = rot(y, lx, lz);
    pieces.push({ prefab: id, x: p.x, z: p.z, yaw: y.yaw, solid: false, ...o });
  };
  at('site-cone', 4.2, -3.5); at('site-cone', 4.2, 3.5); at('site-cone', -4.3, 3.8);
  at('clay-brick-pallet', 1.5, 1.2);
  at('wildflower-clump', 4.2, -3.5, { scale: 1.8 }); at('wildflower-clump', 4.0, 3.2, { scale: 1.8 });
  at('wildflower-clump', -4.2, 3.4, { scale: 1.8 }); at('wildflower-clump', 0, 0, { scale: 2.5 });
  at('wildflower-clump', -2, -3, { scale: 2 }); at('wildflower-clump', 2.5, -1, { scale: 1.6 });
  const hb = s.halfBuilt;
  for (const [lx, lz] of [[-4.6, 0], [4.6, 1]]) {
    const p = rot(hb, lx, lz);
    pieces.push({ prefab: 'wildflower-clump', x: p.x, z: p.z, yaw: hb.yaw, scale: 2.2, solid: false });
  }
  for (const h of s.homes) {
    const p = rot(h, 0, 5.6);
    pieces.push({ prefab: 'wildflower-clump', x: p.x, z: p.z, yaw: h.yaw, scale: 2.2, solid: false });
  }
  boxes.push(...buildPieces(g as unknown as THREE.Scene, pieces, 'estate-cancelled-' + s.id));

  // Three hoarding panels lie flat, face down, their feet in the air, where the gate side stood.
  const sd = gate.side;
  const fallen: StaticPrefabPlacement[] = [];
  for (const [along, inward, jitter] of [[9, 2.8, 0.1], [14, 3.4, -0.25], [-12, 2.6, 0.3]]) {
    const c = sidePoint(sd, gate.t + along);
    const cx = c.x - sd.nx * inward, cz = c.z - sd.nz * inward;
    const phi = sd.yaw + jitter;
    // Laid by Rx(+90 deg): the panel's own height (1.2 m to its middle) runs along +z in the world.
    fallen.push({ id: 'site-hoarding', x: cx + 1.2 * Math.sin(phi), y: heightAt(cx, cz) + 0.05, z: cz - 1.2 * Math.cos(phi), rot: [Math.PI / 2, 0, phi] });
  }
  g.add(buildStaticCells(fallen, { lights: false, name: 'estate-fallen-' + s.id, cls: 'building' }));
  addPlotBoard(g, gate, 'THORNE EVEN-ESTATES\nSAMENESS: CANCELLED', 'estate-cancelled-board-' + s.id);
  return boxes;
}

// ---- groups, stages and beige ---------------------------------------------------------------------------------------

interface SiteGroups { survey: THREE.Group; build: THREE.Group; homes: THREE.Group; cancelled: THREE.Group; caravan: THREE.Group }
const siteGroups: SiteGroups[] = [];

function groupsOf(i: number): SiteGroups {
  let g = siteGroups[i];
  if (!g) {
    const name = (w: string): THREE.Group => { const o = new THREE.Group(); o.name = `estate-${w}-${EVEN_ESTATES[i].id}`; return o; };
    g = siteGroups[i] = { survey: name('survey'), build: name('build'), homes: name('homes'), cancelled: name('cancelled'), caravan: name('caravan') };
  }
  return g;
}

/** The show-homes group or the build group (hoarding, crane, yard, sign) of site `siteIndex` (EVEN_ESTATES order), for estatesLife. */
export function estateGroup(siteIndex: number, which: 'build' | 'homes'): THREE.Group {
  return groupsOf(siteIndex)[which];
}

const BEIGE_MAT = new THREE.MeshLambertMaterial({ color: BEIGE_SIGN });
const originals = new WeakMap<THREE.Mesh, THREE.Material | THREE.Material[]>();

/** Paint every batch mesh in `root` one beige (plates, windows and the mud floor keep their own), or put the originals back. */
function paintBeige(root: THREE.Object3D, on: boolean): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || o.name.startsWith('home-') || o.name === 'estate-dirt') return;
    if (on) {
      if (!originals.has(m)) originals.set(m, m.material);
      m.material = BEIGE_MAT;
    } else {
      const was = originals.get(m);
      if (was) m.material = was;
    }
  });
}

/** Hoardings, show-homes, the half-built house in scaffolding, crane, yard, caravan and sign for every EVEN_ESTATES site, in stage groups. */
export function buildEstates(scene: THREE.Scene, boxes: Box[]): void {
  EVEN_ESTATES.forEach((s, i) => {
    const gr = groupsOf(i);
    const gate = gateOf(s);

    const buildBoxes = buildBuild(gr.build, s, i);

    const homePieces: HomePiece[] = [];
    const homeBoxes: Box[] = [];
    const lit = addHomes(gr.homes, s, homePieces, homeBoxes);
    homeBoxes.push(...buildPieces(gr.homes as unknown as THREE.Scene, homePieces, 'estate-homes-' + s.id));
    // Ending B: exactly one window stays lit, all day.
    const hw = rot(s.homes[0], 2.2, 3.565);
    const beigeLit = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.2),
      new THREE.MeshBasicMaterial({ color: 0xffc46b, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    beigeLit.position.set(hw.x, heightAt(s.homes[0].x, s.homes[0].z) + 2.4, hw.z);
    beigeLit.rotation.y = s.homes[0].yaw;
    beigeLit.name = 'home-window-beige-lit';
    gr.homes.add(beigeLit);

    const vanPieces: HomePiece[] = [];
    const vanBoxes: Box[] = [];
    addCaravan(s, vanPieces, vanBoxes);
    vanBoxes.push(...buildPieces(gr.caravan as unknown as THREE.Scene, vanPieces, 'estate-caravan-' + s.id));

    buildSurvey(gr.survey, s, gate);
    const cancelledBoxes = buildCancelled(gr.cancelled, s, gate);

    for (const g of [gr.survey, gr.build, gr.homes, gr.cancelled, gr.caravan]) scene.add(g);
    stageScoped(gr.survey, [], boxes, (st) => st === 'survey');
    stageScoped(gr.build, buildBoxes, boxes, (st) => st === 'build' || st === 'beigeB');
    stageScoped(gr.homes, homeBoxes, boxes, (st) => st !== 'survey');
    stageScoped(gr.cancelled, cancelledBoxes, boxes, (st) => st === 'cancelledA');
    stageScoped(gr.caravan, vanBoxes, boxes, () => true);
    onEstateStage((st) => {
      const b = st === 'beigeB';
      paintBeige(gr.build, b);
      paintBeige(gr.homes, b);
      paintBeige(gr.caravan, b);
      for (const w of lit) w.visible = !b;
      beigeLit.visible = b;
    });
  });
}

// ---- FX07 (D2): the sites change with the story ------------------------------------------------------------------------
// survey     before #7 (W02): pegs and string, a Levelright survey tripod, a PLOT ACQUIRED board; no hoarding.
// build      from #7 starting (m07-even-estates active) and with W02/W18: E16's build, as it always was.
// cancelledA W17 ending A: hoardings down, the empty show-homes stay (W18), wildflowers through the cones,
//            the gate board reads SAMENESS: CANCELLED.
// beigeB     W17 ending B: everything painted beige, one lit window.
// worldChanges/rows/estates.ts runs the controller (registerWorldState 'estates-stage') that calls setEstateStage.

export type EstateStage = 'survey' | 'build' | 'cancelledA' | 'beigeB';

/** The stage for the world now: W17 (by ending) > W02 or W18 on > #7 in progress > survey. Pure. */
export function estateStageFor(isOn: (id: string) => boolean, m07Active: boolean, ending: 'A' | 'B'): EstateStage {
  if (isOn('W17')) return ending === 'B' ? 'beigeB' : 'cancelledA';
  if (isOn('W02') || isOn('W18') || m07Active) return 'build';
  return 'survey';
}

let currentStage: EstateStage = 'survey';
const stageListeners: ((s: EstateStage) => void)[] = [];

/** The sites' stage now ('survey' until the controller first runs). */
export function estateStage(): EstateStage {
  return currentStage;
}

/** Switch every site to `s` (no-op when unchanged); listeners (estates.ts groups, estatesLife.ts) run at once. */
export function setEstateStage(s: EstateStage): void {
  if (s === currentStage) return;
  currentStage = s;
  for (const fn of stageListeners) fn(s);
}

/** Call `fn` now with the current stage, and again on every change. */
export function onEstateStage(fn: (s: EstateStage) => void): void {
  stageListeners.push(fn);
  fn(currentStage);
}

/**
 * Show `obj` and its colliders `mine` only while `when(stage)` holds: the boxes are pushed into / spliced out of `all`
 * (world.boxes; collide.ts rebuilds its grid when the array's length changes, as stageSets.ts relies on).
 */
export function stageScoped(obj: THREE.Object3D, mine: readonly Box[], all: Box[], when: (s: EstateStage) => boolean): void {
  let on: boolean | null = null;
  onEstateStage((s) => {
    const next = when(s);
    if (next === on) return;
    on = next;
    obj.visible = next;
    if (next) all.push(...mine);
    else {
      for (const b of mine) {
        const i = all.indexOf(b);
        if (i >= 0) all.splice(i, 1);
      }
    }
  });
}
