// Rootwell Field, the second runway (E13 issue A16): the painted runway and its numbers, edge lights, apron, taxiway,
// access drive, hangar, tower, windsock, signs and vignettes; the aeronautics students at work; lights that glow at night.
import * as THREE from 'three';
import { LAYER, flatLayer } from '@lawn/depth';
import { getPrefab } from '@lawn/prefabs';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { gnomeState, makeGnome } from '../npc/gnomes';
import { lightPool, nightGlowMat, onCoastNight } from '../coast/nightLights';
import { buildPieces, planPieces, prefabBox, signBoard, textPlate, type HomePiece } from '../homes/pieces';
import type { JobsDeps } from '../jobs/types';
import { heightAt } from '../terrain/terrain';
import { addGroundToGeometry } from '../terrain/terrainMesh';
import type { Box } from '../types';
import { ROOTWELL_FIELD, type RootwellPart } from './types';

const F = ROOTWELL_FIELD;
const HALF_PI = Math.PI / 2;
const PLATE_BG = 0xf2e8c8;
const RW = F.runway;
const RW_MIN_Z = RW.z - RW.length / 2;
const RW_MAX_Z = RW.z + RW.length / 2;
const EDGE_LIGHT_STEP = 30;
const GLOW_NAME = 'rootwell-field-glow';
const TOWER_GLOW_NAME = 'rootwell-tower-glow';
/** The wing on trestles in front of the hangar, and where the two students stand. */
const WING = { x: 1248, z: 664, len: 8 };
const SANDER = { x: 1250.6, z: 663, yaw: -HALF_PI };
const CLIPBOARD = { x: 1248, z: 670.4, yaw: Math.PI };
/** The student who has been pushing the third plane for some time, from behind its tail (it faces east). */
const PUSHER = { x: 1233.1, z: 614, yaw: HALF_PI };
/** The controller stands at the tower cab's east window (the cab box is solid, so she is half in the glass). */
const CAB = { floor: 6.95, localZ: 1.95, glassZ: 2.058 };
/** The plane spots game code parks aircraft on (config.ts ROOTWELL_AIRFIELD.planeSpots). */
const SPOT_Z = [570, 592, 614];
const SPOT_X = 1238;
const TAXI_Z = (F.taxiway.minZ + F.taxiway.maxZ) / 2;
/** Parking box of each spot (x range, half-depth in z): the Crop Dusters (spots 1 and 3) are 10.5 m across, the Hedge-Hopper 6. */
const BOX_X0 = 1232.5, BOX_X1 = 1245.5;
const SPOT_HALF = [7.2, 5, 7.2];

/** A flat rectangle in world coordinates, `w` along x and `d` along z, centred at (cx, cz), at height y. */
function flatRect(w: number, d: number, cx: number, cz: number, y: number): THREE.BufferGeometry {
  return new THREE.PlaneGeometry(w, d).rotateX(-HALF_PI).translate(cx, y, cz);
}

/** One merged flat mesh on a draw layer (its own material), draped on the ground. */
function flatMesh(geos: THREE.BufferGeometry[], color: number, layer: number, name: string): THREE.Mesh | null {
  if (!geos.length) return null;
  const merged = mergeGeometries(geos.map((g) => addGroundToGeometry(g.index ? g.toNonIndexed() : g)), false);
  if (!merged) return null;
  const mesh = new THREE.Mesh(merged, flatLayer(new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }), layer));
  mesh.name = name;
  mesh.receiveShadow = true;
  return mesh;
}

let haloTex: THREE.CanvasTexture | null | undefined;
/** A soft round glow for the edge-light halos (null off-DOM: the sprites then draw as plain dots). */
function haloTexture(): THREE.CanvasTexture | null {
  if (haloTex !== undefined) return haloTex;
  haloTex = null;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.3, 'rgba(255,255,255,0.5)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  haloTex = new THREE.CanvasTexture(c);
  return haloTex;
}

/** A thin painted strip from (x0, z0) to (x1, z1). */
function strip(x0: number, z0: number, x1: number, z1: number, w: number, y: number): THREE.BufferGeometry {
  const len = Math.hypot(x1 - x0, z1 - z0);
  return new THREE.PlaneGeometry(w, len).rotateX(-HALF_PI).rotateY(Math.atan2(x1 - x0, z1 - z0))
    .translate((x0 + x1) / 2, y, (z0 + z1) / 2);
}

/** Seven-segment digits: a top, b upper right, c lower right, d bottom, e lower left, f upper left, g middle. */
const SEGMENTS: Record<string, string> = { '1': 'bc', '3': 'abcdg', '6': 'acdefg', '8': 'abcdefg' };

/**
 * Big painted digits centred at (cx, cz). dir 1 reads from the south (up is north, right is east), -1 from the north.
 * Each digit is 4 wide and 8 tall, strokes 0.7.
 */
function numberGeos(text: string, cx: number, cz: number, dir: 1 | -1, y: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const dw = 4, dh = 8, t = 0.7, gap = 2;
  const total = text.length * dw + (text.length - 1) * gap;
  [...text].forEach((ch, i) => {
    const u0 = -total / 2 + i * (dw + gap) + dw / 2;
    const put = (u: number, v: number, w: number, d: number): void => {
      out.push(flatRect(w, d, cx + dir * (u0 + u), cz - dir * v, y));
    };
    for (const s of SEGMENTS[ch] ?? '') {
      if (s === 'a') put(0, dh / 2 - t / 2, dw, t);
      else if (s === 'g') put(0, 0, dw, t);
      else if (s === 'd') put(0, -dh / 2 + t / 2, dw, t);
      else if (s === 'b') put(dw / 2 - t / 2, dh / 4, t, dh / 2);
      else if (s === 'c') put(dw / 2 - t / 2, -dh / 4, t, dh / 2);
      else if (s === 'e') put(-dw / 2 + t / 2, -dh / 4, t, dh / 2);
      else if (s === 'f') put(-dw / 2 + t / 2, dh / 4, t, dh / 2);
    }
  });
  return out;
}

/** How far a prefab reaches along its own front (+z) at scale s; 1 m while it is not in the catalogue yet. */
function front(id: string, s = 1): number {
  return getPrefab(id) ? prefabBox(id).max.z * s : 1;
}

/** A plate on a piece's front face (the way its yaw looks), `lateral` metres to its right. */
function plateOn(p: HomePiece, text: string, y: number, w: number, h: number, lateral = 0): THREE.Mesh {
  const d = front(p.prefab, p.scale ?? 1) + 0.06;
  const sn = Math.sin(p.yaw), cs = Math.cos(p.yaw);
  const x = p.x + sn * d + cs * lateral, z = p.z + cs * d - sn * lateral;
  return textPlate(text, x, heightAt(x, z) + y, z, p.yaw, { w, h, bg: PLATE_BG });
}

/** A soft dark blot for the oil stains (radial alpha), or null where there is no canvas (tests). */
let blotTex: THREE.CanvasTexture | null | undefined;
function blotTexture(): THREE.CanvasTexture | null {
  if (blotTex !== undefined) return blotTex;
  blotTex = null;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(0.6, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  blotTex = new THREE.CanvasTexture(c);
  return blotTex;
}

/** A thin rope between two points (merged into one mesh by the caller). */
function ropeGeo(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): THREE.BufferGeometry {
  const len = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
  const o = new THREE.Object3D();
  o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  o.lookAt(x1, y1, z1);
  o.updateMatrix();
  return new THREE.BoxGeometry(0.035, 0.035, len).applyMatrix4(o.matrix);
}

/** `out.pieces` (tests) receives every prefab piece the field stands. */
export function buildRootwellField(scene: THREE.Scene, boxes: Box[], out?: { pieces: HomePiece[] }): void {
  const root = new THREE.Group();
  root.name = 'rootwell-field';
  const g = (x: number, z: number): number => heightAt(x, z);
  const add = (m: THREE.Object3D | null): void => { if (m) root.add(m); };

  // ---- Ground: runway, apron, taxiway, access drive --------------------------------------------------------------
  add(flatMesh([flatRect(RW.width, RW.length, RW.x, RW.z, 0.03)], 0x3b3d40, LAYER.road, 'rootwell-runway'));
  const ap = F.apron, tw = F.taxiway, ac = F.access;
  add(flatMesh([
    flatRect(ap.maxX - ap.minX, ap.maxZ - ap.minZ, (ap.minX + ap.maxX) / 2, (ap.minZ + ap.maxZ) / 2, 0.03),
    flatRect(tw.maxX - tw.minX, tw.maxZ - tw.minZ, (tw.minX + tw.maxX) / 2, (tw.minZ + tw.maxZ) / 2, 0.03),
    strip(ac.from.x, ac.from.z, ac.to.x, ac.to.z, ac.width, 0.03),
  ], 0x9a9ea3, LAYER.area, 'rootwell-apron'));
  // Patched slabs (G5#24): darker repaired squares between the parked planes and by the hangar, on the decal layer.
  const PATCHES: [number, number, number, number][] = [
    [1224, 548, 3.2, 2.2], [1255, 556, 2.6, 3], [1236, 540, 4, 2], [1219, 636, 2.4, 1.8],
    [1256, 626, 3, 2], [1252, 648, 2.2, 3.4], [1236, 602, 1.8, 2.6],
  ];
  add(flatMesh(PATCHES.map(([x, z, w, d]) => flatRect(w, d, x, z, 0.034)), 0x7f8489, LAYER.decal, 'rootwell-apron-patches'));

  // ---- Paint: white (edges, centre dashes, bars, numbers, the H), yellow (taxi lines, the pad ring) ----------------
  const white: THREE.BufferGeometry[] = [];
  const yellow: THREE.BufferGeometry[] = [];
  const y1 = 0.05;
  for (const sx of [-1, 1]) white.push(flatRect(0.3, RW.length - 4, RW.x + sx * (RW.width / 2 - 0.7), RW.z, y1));
  for (let z = RW_MIN_Z + 40; z <= RW_MAX_Z - 40; z += 18) white.push(flatRect(0.5, 9, RW.x, z, y1));
  for (const end of [RW_MIN_Z, RW_MAX_Z]) {
    const s = end === RW_MIN_Z ? 1 : -1;
    // Threshold piano keys, and touchdown-zone bars 60 m in.
    for (let k = -4; k <= 4; k++) {
      if (k === 0) continue;
      white.push(flatRect(1.2, 10, RW.x + k * 2.4, end + s * 8.5, y1));
    }
    for (const sx of [-1, 1]) {
      white.push(flatRect(1.4, 4.5, RW.x + sx * 5.5, end + s * 60, y1));
      white.push(flatRect(1.4, 4.5, RW.x + sx * 8, end + s * 72, y1));
    }
  }
  white.push(...numberGeos('36', RW.x, RW_MIN_Z + 27, -1, y1));
  white.push(...numberGeos('18', RW.x, RW_MAX_Z - 27, 1, y1));
  const pad = F.pad;
  white.push(flatRect(0.5, 4.4, pad.x - 1.1, pad.z, y1), flatRect(0.5, 4.4, pad.x + 1.1, pad.z, y1), flatRect(2.7, 0.5, pad.x, pad.z, y1));
  yellow.push(new THREE.RingGeometry(pad.r - 0.9, pad.r - 0.5, 40).rotateX(-HALF_PI).translate(pad.x, y1, pad.z));
  // Taxi lines: each spot east to a lane at x 1252, along it, then east to the runway edge on the taxiway.
  const lane = 1252;
  for (const z of SPOT_Z) yellow.push(strip(SPOT_X + 7.5, z, lane, z, 0.25, y1));
  yellow.push(strip(lane, SPOT_Z[0], lane, SPOT_Z[2], 0.25, y1));
  yellow.push(strip(lane, TAXI_Z, tw.maxX, TAXI_Z, 0.25, y1));
  // Each spot: a painted parking box (the taxi line enters its east side) and a stop bar at the nose.
  SPOT_Z.forEach((z, i) => {
    const hz = SPOT_HALF[i], cx = (BOX_X0 + BOX_X1) / 2;
    yellow.push(
      flatRect(BOX_X1 - BOX_X0, 0.18, cx, z - hz, y1), flatRect(BOX_X1 - BOX_X0, 0.18, cx, z + hz, y1),
      flatRect(0.18, hz * 2, BOX_X0, z, y1), flatRect(0.18, hz * 2, BOX_X1, z, y1),
      flatRect(0.3, 3, 1243.4, z, y1),
    );
  });
  add(flatMesh(white, 0xf2f2f2, LAYER.marking, 'rootwell-paint'));
  add(flatMesh(yellow, 0xf2c230, LAYER.decal, 'rootwell-paint-yellow'));

  // The overrun: two scorched skids off the north end into the grass.
  add(flatMesh([
    strip(RW.x - 3.4, RW_MIN_Z + 1, RW.x - 5.2, RW_MIN_Z - 14, 0.35, 0.04),
    strip(RW.x - 1.6, RW_MIN_Z + 1, RW.x - 3.4, RW_MIN_Z - 14, 0.35, 0.04),
  ], 0x1c1a18, LAYER.decal, 'rootwell-skid'));

  // ---- Edge lights (prefab) and the glowing heads (merged, brightened at night) -----------------------------------
  const pieces: HomePiece[] = [];
  const put = (p: HomePiece): HomePiece => { pieces.push(p); return p; };
  const heads: THREE.BufferGeometry[] = [];
  const headY = getPrefab('runway-edge-light') ? prefabBox('runway-edge-light').max.y - 0.045 : 0.36;
  // The halo (G5#25): one soft sprite per lamp round its head (shared material, additive, only at night).
  const halo = new THREE.SpriteMaterial({ map: haloTexture(), color: 0xffe7a0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  for (let z = RW_MIN_Z; z <= RW_MAX_Z + 0.1; z += EDGE_LIGHT_STEP) {
    for (const sx of [-1, 1]) {
      const x = RW.x + sx * (RW.width / 2 + 1.5);
      put({ prefab: 'runway-edge-light', x, z, yaw: 0, solid: false });
      heads.push(addGroundToGeometry(new THREE.SphereGeometry(0.19, 8, 6).translate(x, headY, z)));
      // The pool of light on the ground round each lamp (additive, only at night).
      root.add(lightPool(x, g(x, z), z, 2.4, 0xffe7a0, 0.5));
      const sp = new THREE.Sprite(halo);
      sp.position.set(x, g(x, z) + headY, z);
      sp.scale.set(3.6, 3.6, 1);
      root.add(sp);
    }
  }
  onCoastNight((n) => { halo.opacity = 0.85 * n; });
  const glow = new THREE.Mesh(mergeGeometries(heads, false) ?? new THREE.BufferGeometry(), nightGlowMat(0xffe7a0, 2.5));
  glow.name = GLOW_NAME;
  root.add(glow);

  // ---- Buildings -------------------------------------------------------------------------------------------------
  put({ prefab: 'hangar', x: F.hangar.x, z: F.hangar.z, yaw: F.hangar.yaw });
  const towerPiece = put({ prefab: 'rootwell-control-tower', x: F.tower.x, z: F.tower.z, yaw: F.tower.yaw });
  put({ prefab: 'windsock-mast', x: F.windsock.x, z: F.windsock.z, yaw: 0 });
  const cabin = put({ prefab: 'portacabin', x: 1218, z: 606, yaw: HALF_PI });
  add(plateOn(cabin, 'AERONAUTICS DEPT.\nOFFICE HOURS: WHEN AIRBORNE', 2.1, 2.4, 0.7));

  // ---- Signs: boards with the text printed on both faces ---------------------------------------------------------
  const boards: ReturnType<typeof signBoard>[] = [];
  const sign = (o: Parameters<typeof signBoard>[0]): void => {
    const b = signBoard(o);
    b.piece.solid = false;
    put(b.piece);
    root.add(b.plates);
    boards.push(b);
  };
  sign({ front: 'ROOTWELL FIELD\nFLATTER THAN THE FLATS', back: 'THANK YOU FOR LANDING\n(OR NOT)', x: 1196, z: 575.5, yaw: -HALF_PI, w: 2.4, h: 0.9 });
  sign({ front: 'TOWER\nIF NOBODY ANSWERS,\nYOU ARE CLEARED', back: 'THE TOWER CAN SEE YOU.\nIT IS CHOOSING NOT TO.', x: 1240, z: 517, yaw: HALF_PI, w: 2.4, h: 1.1 });
  sign({ front: 'STUDENTS: ONE PLANE.\nFOUR OF YOU.\nTAKE TURNS.', back: 'THE PLANE IS FINE.\nTHE STUDENTS\nARE THE PROBLEM.', x: 1222, z: 556, yaw: HALF_PI, w: 2.4, h: 1.1 });
  sign({ front: 'MIND THE ANTHILL\n↖', back: 'THE ANTHILL IS THAT WAY.\n(NOT THIS WAY)', x: 1322, z: RW_MIN_Z + 4, yaw: Math.PI, w: 2.2, h: 0.95 });
  fieldBoards = boards;

  // ---- Vignette 1: a wing on trestles in front of the hangar, half-painted ---------------------------------------
  const trestleH = getPrefab('crate') ? prefabBox('crate').max.y : 0.8;
  for (const dz of [-2.4, 2.4]) put({ prefab: 'crate', x: WING.x, z: WING.z + dz, yaw: 0, solid: false });
  const wingY = g(WING.x, WING.z) + trestleH + 0.12;
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.18, WING.len), new THREE.MeshLambertMaterial({ color: 0xe8e2c8 }));
  wing.position.set(WING.x, wingY, WING.z);
  wing.rotation.z = 0.04;
  wing.castShadow = true;
  wing.name = 'rootwell-spare-wing';
  root.add(wing);
  boxes.push({ minX: WING.x - 0.9, maxX: WING.x + 0.9, minZ: WING.z - WING.len / 2, maxZ: WING.z + WING.len / 2, h: wingY + 0.2 });
  // The roundel: a blue disc, half of it painted over with red, on the wing's top face.
  const disc = (r: number, color: number, arc: number, layer: number): THREE.Mesh => {
    const geo = new THREE.CircleGeometry(r, 24, 0, arc).rotateX(-HALF_PI);
    const m = new THREE.Mesh(geo, flatLayer(new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }), layer));
    m.position.set(WING.x, wingY + 0.1, WING.z - 1.2);
    return m;
  };
  root.add(disc(0.55, 0x2a6fdb, Math.PI * 2, LAYER.marking));
  root.add(disc(0.3, 0xc0392b, Math.PI, LAYER.decal));
  put({ prefab: 'glaze-extra-toolbox', x: WING.x - 1.6, z: WING.z + 1.2, yaw: 0.3, solid: false });
  put({ prefab: 'glaze-extra-toolbox', x: WING.x - 1.9, z: WING.z - 0.2, yaw: -0.5, solid: false, tint: 0xc0392b });
  put({ prefab: 'site-cone', x: WING.x + 1.8, z: WING.z - 3.2, yaw: 0, solid: false });
  put({ prefab: 'ladder', x: WING.x + 1.4, z: WING.z + 3.6, yaw: HALF_PI, solid: false });

  // ---- Vignette 2: the very small tower: a deck chair, a picnic set and the FLIGHT RECORDS board ----------------
  put({ prefab: 'deck-chair', x: F.tower.x + 3, z: F.tower.z + 2.5, yaw: HALF_PI, solid: false });
  put({ prefab: 'picnic-table', x: F.tower.x + 5.5, z: F.tower.z - 3, yaw: 0, solid: false });
  // A notice board (scaled 1.2: face centre at 1.8 m): the title in the middle, three paper planes stuck nose-first into
  // the face above and below it.
  sign({ board: 'notice-board', scale: 1.2, front: 'FLIGHT RECORDS', back: 'NO RECORD OF ANY\nOF THIS GOING WELL', x: 1224, z: 526, yaw: 0, w: 1.4, h: 0.5 });
  const faceZ = 526 + 0.11 * 1.2 + 0.02;
  ([[-0.45, 1.3, 0.25], [0.4, 1.35, -0.2], [0, 2.25, 0.05]] as const).forEach(([l, y, a]) => {
    put({ prefab: 'paper-plane', x: 1224 + l, z: faceZ + 0.15, yaw: Math.PI + a, solid: false, y });
  });
  put({ prefab: 'essay-page', x: 1226.2, z: 527.2, yaw: 0.6, solid: false });

  // ---- Vignette 3: the overrun, ending in a hay pile -------------------------------------------------------------
  const oz = RW_MIN_Z - 16;
  put({ prefab: 'hay-bale', x: RW.x - 6, z: oz, yaw: 0.2 });
  put({ prefab: 'hay-bale', x: RW.x - 7.8, z: oz - 0.4, yaw: -0.3 });
  put({ prefab: 'crate', x: RW.x - 6.6, z: oz - 1.8, yaw: 0.5 });
  sign({ front: "OVERRUN\n(PROFESSOR'S PARKING)", back: 'IF YOU CAN READ THIS,\nYOU ARE NOT IN THE HAY.', x: RW.x - 2, z: oz + 1, yaw: Math.PI, w: 2.2, h: 0.8 });

  // ---- Vignette 4: a queue of four benches, waiting for a turn ---------------------------------------------------
  for (let i = 0; i < 4; i++) put({ prefab: 'bench', x: 1222, z: 624 + i * 2.4, yaw: HALF_PI });
  sign({ front: 'WAITING FOR A TURN', back: 'NOW SERVING:\nNO ONE', x: 1222.6, z: 621, yaw: HALF_PI, w: 2, h: 0.6 });

  // ---- The working apron (G5#24): lines, chocks, ropes, a cart, a bowser, cones, oil, hangar clutter, a pusher -----------
  const loose = (prefab: string, x: number, z: number, yaw = 0, extra: Partial<HomePiece> = {}): HomePiece =>
    put({ prefab, x, z, yaw, solid: false, ...extra });
  const ropes: THREE.BufferGeometry[] = [];
  // Per spot: the plane's wheels and wingtips (Crop Duster scaled 3.75, tail wheels 0.75 apart; the Hedge-Hopper at 1).
  const tailX = [1234.7, 1235.7, 1234.7], tailR = [0.075, 0.05, 0.075];
  const wingX = [1237.7, 1238, 1237.7], tipZ = [5.2, 2.95, 5.2], tipY = [1.88, 0.36, 1.88], pegZ = [6.4, 3.7, 6.4];
  SPOT_Z.forEach((z, i) => {
    // Chocks against the tail wheels (their tall face west, toward the wheel), two pegs off the wingtips.
    loose('wheel-chocks', tailX[i] + tailR[i] + 0.175, z, -HALF_PI);
    for (const s of [-1, 1]) {
      loose('tie-down-peg', wingX[i], z + s * pegZ[i], s * 0.9);
      const px = wingX[i], pz = z + s * pegZ[i];
      ropes.push(ropeGeo(px, g(px, pz) + 0.19, pz, wingX[i], g(px, z) + tipY[i], z + s * tipZ[i]));
    }
  });
  const ropeMesh = new THREE.Mesh(mergeGeometries(ropes, false) ?? new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ color: 0xa88a58 }));
  ropeMesh.name = 'rootwell-tiedown-ropes';
  ropeMesh.castShadow = true;
  root.add(ropeMesh);
  loose('aero-tool-cart', 1238.8, 582, -HALF_PI - 0.12);
  loose('glaze-extra-toolbox', 1236.4, 581.4, 0.5);
  for (const [x, z] of [[1245.2, 563.4], [1245.2, 576.6], [1231.6, 611.4], [1231.6, 616.6], [1243.3, 673.4]]) loose('site-cone', x, z);
  // The fuel bowser by the hangar (AVGAS printed on both sides of its band).
  const bowser = put({ prefab: 'fuel-bowser', x: 1245.2, z: 677.5, yaw: Math.PI });
  if (getPrefab('fuel-bowser')) {
    const by = (planPieces([bowser]).placements[0]?.y ?? g(bowser.x, bowser.z)) + 1.22;
    for (const s of [-1, 1]) {
      root.add(textPlate('AVGAS\n(PROBABLY)', bowser.x - s * 0.335, by, bowser.z + 0.3, -s * HALF_PI, { w: 0.8, h: 0.42, bg: 0xc8352f, fg: 0xffffff }));
    }
  }
  loose('glaze-extra-toolbox', 1241.4, 662.6, 0.4);
  // Hangar clutter along the apron side of the hangar (its doorway is dark, 658 to 678 in z).
  loose('crate', 1239.8, 657.4, 0.1);
  loose('crate', 1239.8, 678.8, -0.1);
  loose('oil-drum', 1240.1, 676.8);
  loose('oil-drum', 1240.9, 677.8);
  loose('ladder', 1239.35, 659.7, HALF_PI);
  // The hangar door light: a lamp post by the doorway, a glowing head and a pool of light on the apron.
  const lamp = loose('euro-lamp-post', 1241.3, 656.6);
  const lampBase = planPieces([lamp]).placements[0]?.y ?? g(lamp.x, lamp.z);
  if (getPrefab('euro-lamp-post')) {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.24), nightGlowMat(0xffd27a, 3, 0xe8dca8));
    head.position.set(lamp.x, lampBase + 3.9, lamp.z);
    root.add(head);
  }
  root.add(lightPool(1242.5, g(1242.5, 663), 663, 7.5, 0xffd9a0, 0.6));
  // Oil stains where engines drip: under the noses of the Crop Dusters and by the bowser.
  const blot = blotTexture();
  const oil = (x: number, z: number, rx: number, rz: number): void => {
    const mat = flatLayer(new THREE.MeshBasicMaterial({ color: 0x14110e, map: blot, transparent: true, opacity: 0.5, depthWrite: false }), LAYER.decal);
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 20).rotateX(-HALF_PI).scale(rx, 1, rz), mat);
    m.position.set(x, g(x, z) + 0.05, z);
    m.name = 'rootwell-oil';
    root.add(m);
  };
  oil(1240.4, SPOT_Z[0] + 0.3, 1.6, 1.1);
  oil(1236.6, SPOT_Z[0] - 0.4, 0.8, 0.6);
  oil(1240.2, SPOT_Z[2] - 0.2, 1.8, 1.2);
  oil(1241, SPOT_Z[1] + 0.2, 1.1, 0.8);
  oil(1244.2, 681, 1.6, 1);
  oil(1241.8, 666, 1.3, 2.4);

  // ---- Tower cab at night (G5#25): lit panes just outside the dark glass, a beacon on the roof ----------------------
  if (getPrefab('rootwell-control-tower')) {
    const base = planPieces([towerPiece]).placements[0]?.y ?? g(towerPiece.x, towerPiece.z);
    const cab = new THREE.Group();
    cab.name = TOWER_GLOW_NAME;
    cab.position.set(towerPiece.x, base, towerPiece.z);
    cab.rotation.y = towerPiece.yaw;
    const paneMat = nightGlowMat(0xffd27a, 1.8, 0x1c2128);
    for (const [px, pz, ry] of [[0, CAB.glassZ, 0], [0, -CAB.glassZ, Math.PI], [CAB.glassZ, 0, HALF_PI], [-CAB.glassZ, 0, -HALF_PI]] as const) {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), paneMat);
      pane.position.set(px, 8.15, pz);
      pane.rotation.y = ry;
      cab.add(pane);
    }
    // The beacon: a lens and a thin beam on a turntable, turning once every 2 s, lit only at night.
    const beacon = new THREE.Group();
    beacon.position.set(-0.9, 9.62, -0.9);
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.2, 8), new THREE.MeshLambertMaterial({ color: 0x3b4048 }));
    turret.position.y = -0.0;
    beacon.add(turret);
    const spin = new THREE.Group();
    spin.position.y = 0.2;
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.26), nightGlowMat(0x66ff99, 4, 0x3a5a46));
    lens.position.z = 0.1;
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.1, 6),
      new THREE.MeshBasicMaterial({ color: 0x66ff99, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    beam.position.z = 3.2;
    spin.add(lens, beam);
    spin.visible = false;
    beacon.add(spin);
    cab.add(beacon);
    root.add(cab);
    onCoastNight((n, dt) => {
      spin.visible = n > 0.05;
      if (spin.visible) spin.rotation.y += dt * Math.PI;
    });
  }

  if (out) out.pieces = pieces;
  boxes.push(...buildPieces(scene, pieces, 'rootwell-field-scenery'));
  scene.add(root);
}

let fieldBoards: ReturnType<typeof signBoard>[] = [];
/** The sign boards of the last build (tests: each board's plates sit on its ground). */
export function lastFieldBoards(): readonly ReturnType<typeof signBoard>[] {
  return fieldBoards;
}

/** The aeronautics students, runway lights at night. */
export function installFieldLife(deps: JobsDeps): RootwellPart {
  const life = new THREE.Group();
  life.name = 'rootwell-field-life';
  deps.scene.add(life);
  const look = (hat: number, suit: number) => ({
    hat, shirt: suit, pants: suit, skin: 0xe0ac69, boots: 0x3a2a1a, beard: null, hair: null,
    freckles: true, dress: false, glasses: false, bowlCut: null,
  });
  const sander = makeGnome(life, look(0x6b4a2b, 0xf08a1c));
  const clip = makeGnome(life, look(0x6b4a2b, 0x2ec4b6));
  sander.object.name = 'rootwell-sander';
  clip.object.name = 'rootwell-clipboard';
  const sy = heightAt(SANDER.x, SANDER.z), cy = heightAt(CLIPBOARD.x, CLIPBOARD.z);
  sander.object.position.set(SANDER.x, sy, SANDER.z);
  sander.object.rotation.y = SANDER.yaw;
  clip.object.position.set(CLIPBOARD.x, cy, CLIPBOARD.z);
  clip.object.rotation.y = CLIPBOARD.yaw;
  // The pusher leans into the tail of the third plane; the controller stands at the tower cab's east window.
  const pusher = makeGnome(life, look(0x6b4a2b, 0x4f7fd6));
  pusher.object.name = 'rootwell-pusher';
  pusher.object.rotation.order = 'YXZ';
  const py = heightAt(PUSHER.x, PUSHER.z);
  pusher.object.position.set(PUSHER.x, py, PUSHER.z); // W4-1: placed at once, not left at (0, 0) until the player is near
  pusher.object.rotation.y = PUSHER.yaw;
  const ctl = makeGnome(life, look(0xd8d2c0, 0x2f3b4a));
  ctl.object.name = 'rootwell-controller';
  const cabBase = (planPieces([{ prefab: 'rootwell-control-tower', x: F.tower.x, z: F.tower.z, yaw: F.tower.yaw }]).placements[0]?.y
    ?? heightAt(F.tower.x, F.tower.z)) + CAB.floor;
  // The tower's local +z faces east (yaw PI/2): the runway.
  const ctlX = F.tower.x + CAB.localZ, ctlZ = F.tower.z;
  ctl.object.position.set(ctlX, cabBase, ctlZ);
  ctl.object.rotation.y = HALF_PI;

  // The edge lights, the tower panes and the beacon are driven by coast/nightLights (nightGlowMat, lightPool).
  return {
    update(dt, t) {
      if (Math.hypot(deps.player.x - PUSHER.x, deps.player.z - PUSHER.z) < 250) {
        ctl.update(gnomeState(ctlX, cabBase, ctlZ, HALF_PI, 0), dt);
        pusher.update(gnomeState(PUSHER.x, py, PUSHER.z, PUSHER.yaw, 0), dt);
        pusher.object.rotation.x = 0.32;
        pusher.arms.left.rotation.x = pusher.arms.right.rotation.x = -1.45;
      }
      if (Math.hypot(deps.player.x - SANDER.x, deps.player.z - SANDER.z) > 250) return;
      // The sander rubs the wing's edge; the clipboard holder turns to the wing and away every few seconds.
      sander.update(gnomeState(SANDER.x, sy, SANDER.z, SANDER.yaw, 0), dt);
      sander.arms.right.rotation.x = -1.1 + Math.sin(t * 7) * 0.35;
      const turn = Math.floor(t / 4) % 2 === 0 ? CLIPBOARD.yaw : CLIPBOARD.yaw - 1.2;
      clip.object.rotation.y += (turn - clip.object.rotation.y) * Math.min(1, dt * 3);
      clip.update(gnomeState(CLIPBOARD.x, cy, CLIPBOARD.z, clip.object.rotation.y, 0), dt);
      clip.arms.left.rotation.x = -1.2;
    },
  };
}
