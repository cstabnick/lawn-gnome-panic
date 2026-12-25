// Pinwheel Ridge, the wind farm (E13 issue A17): ten giant garden pinwheels along the crest (static masts, ten spinning
// rotors), Ragwort Coilspring's control hut and the substation, the HOA's cables, the pinwheels' names, and Ragwort at work.
import * as THREE from 'three';
import { LAYER, flatLayer } from '@lawn/depth';
import { buildPrefab, getPrefab, type StaticPrefabPlacement } from '@lawn/prefabs';
import { buildStaticCells, registerCull } from '../engine/cull';
import { gnomeState, makeGnome } from '../npc/gnomes';
import { homeOf, registerHome } from '../homes/data';
import { buildPieces, prefabBox, signBoard, textPlate, type HomePiece, type SignBoardOpts } from '../homes/pieces';
import type { JobsDeps } from '../jobs/types';
import { trails } from '../worldBuild/levels';
import { playAt } from '../sound/bus';
import { heightAt } from '../terrain/terrain';
import type { Box } from '../types';
import { PINWHEEL_SIZE, ROOTWELL_SOUNDS, WIND_FARM, type RootwellPart } from './types';

const COLOURS = { red: 0xd8342c, yellow: 0xf2c12e, blue: 0x2a6fdb } as const;
const PLATE_BG = 0xf2e8c8;
const HOA_BG = 0xe8e8e8;
/** Name plates by mast index. Colours cycle red, yellow, blue, so BIG RED (3) and LITTLE RED (6) sit on red rotors. */
const NAMES = ['MARGARET', 'OLD SPIN', 'THE NEW ONE', 'BIG RED', 'SULKS', 'DOROTHY', 'LITTLE RED', 'WHIRLY BOB', 'SPARE', 'NO. 10 (SHY)'];
/** Cable trench: a strip 0.5 m wide, 3 m north of each mast's centre (the plinths are 4 m square). */
const TRENCH_HALF = 0.25;
const TRENCH_Z = -3;
/** Wind-bent grass: how many tufts, and the seed of their deterministic scatter. */
const TUFTS = 180;
const TUFT_SEED = 7;
const TUFT_LEAN = -0.25; // radians, tops lean north, away from the southern prevailing wind
/** Masts the HOA re-cabled. */
const HOA_MASTS = [1, 4, 7];
const HALF = Math.PI / 2;
const MAST_SCALE = 2;
const ROTOR_SCALE = 2;
const ROTOR_OFFSET_Y = -9; // the rotor's centre is 4.5 x 2 above its own origin
const ROTOR_FORWARD = 1.4;
const SPIN_RANGE = 900;
const WHOOSH_RANGE = 140;
const RAGWORT_RANGE = 250;

const rotors: THREE.Group[] = [];
/** What the last buildWindFarm printed (plate and board faces) and placed (prefab ids), for the tests. */
let printed: string[] = [];
let placedIds: string[] = [];
let nameList: { name: string; colour: string }[] = [];
let tufts: StaticPrefabPlacement[] = [];

/** How many rotors the last buildWindFarm made. */
export function rotorCount(): number {
  return rotors.length;
}

/** The wind-bent grass tufts the last buildWindFarm placed. */
export function windFarmTufts(): readonly StaticPrefabPlacement[] {
  return tufts;
}

/** Every sign and plate text the last buildWindFarm printed (faces joined by no separator, one entry per face). */
export function windFarmTexts(): readonly string[] {
  return printed;
}

/** The prefab ids the last buildWindFarm placed as pieces. */
export function windFarmPieceIds(): readonly string[] {
  return placedIds;
}

/** The name plates the last buildWindFarm hung, mast by mast, with the colour of that mast's rotor. */
export function pinwheelNamePlates(): readonly { name: string; colour: string }[] {
  return nameList;
}

/** How far a prefab reaches along its own front (+z), metres at scale s. */
function front(id: string, fallback: number, s = 1): number {
  return getPrefab(id) ? prefabBox(id).max.z * s : fallback;
}
function back(id: string, fallback: number, s = 1): number {
  return getPrefab(id) ? -prefabBox(id).min.z * s : fallback;
}

/** A plate on the face of a piece that looks along its yaw (`d` metres out, `lateral` to its right). */
function plateAt(x: number, z: number, yaw: number, d: number, text: string, y: number, w: number, h: number, bg = PLATE_BG, lateral = 0): THREE.Mesh {
  const sn = Math.sin(yaw), cs = Math.cos(yaw);
  const px = x + sn * d + cs * lateral, pz = z + cs * d - sn * lateral;
  printed.push(text);
  return textPlate(text, px, heightAt(px, pz) + y, pz, yaw, { w, h, bg });
}

/** A free-standing sign on its board (signBoard), both faces printed; small boards are not colliders. */
function sign(o: SignBoardOpts, add: (p: HomePiece) => void, life: THREE.Group): void {
  const s = signBoard(o);
  s.piece.solid = false;
  add(s.piece);
  life.add(s.plates);
  printed.push(o.front, o.back ?? o.front);
}

/** A dark earth strip draped on the ground along a polyline: one merged mesh on the decal layer. */
function cableTrench(pts: [number, number][]): THREE.Mesh {
  const pos: number[] = [];
  const idx: number[] = [];
  let row = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
    const len = Math.hypot(bx - ax, bz - az);
    const ux = (bx - ax) / len, uz = (bz - az) / len;
    const nx = -uz * TRENCH_HALF, nz = ux * TRENCH_HALF;
    const steps = Math.max(1, Math.ceil(len / 2));
    for (let s = i === 1 ? 0 : 1; s <= steps; s++) {
      const f = s / steps;
      const x = ax + (bx - ax) * f, z = az + (bz - az) * f;
      for (const side of [1, -1]) {
        const vx = x + nx * side, vz = z + nz * side;
        pos.push(vx, heightAt(vx, vz) + 0.02, vz);
      }
      if (row > 0) {
        const a = 2 * (row - 1), b = a + 1, c = a + 2, d = a + 3;
        idx.push(a, b, c, b, d, c);
      }
      row++;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mat = flatLayer(new THREE.MeshLambertMaterial({ color: 0x4a3a2a, side: THREE.DoubleSide }), LAYER.decal);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'pinwheel-cable-trench';
  return mesh;
}

/** A deterministic 0..1 hash of n (the same scatter every build). */
function hash01(n: number): number {
  const s = Math.sin(n * 127.1 + TUFT_SEED * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** The crest height at x, linear between the pinwheels' crest points. */
function crestAt(x: number): number {
  const ps = WIND_FARM.pinwheels;
  if (x <= ps[0].x) return ps[0].z;
  for (let i = 1; i < ps.length; i++) {
    if (x <= ps[i].x) return ps[i - 1].z + ((ps[i].z - ps[i - 1].z) * (x - ps[i - 1].x)) / (ps[i].x - ps[i - 1].x);
  }
  return ps[ps.length - 1].z;
}

/** Distance from (x, z) to the segment a-b. */
// local on purpose: takes [x, z] point pairs, not six numbers
function distToSeg(x: number, z: number, a: [number, number], b: [number, number]): number {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t));
}

/** Tufts along the thin-snow crest (within 10 m of the crest line) inside the site, leaning north, kept clear of the plinths, hut, substation and track. */
function windBentGrass(keepOut: { x: number; z: number; r: number }[], track: [number, number][][]): StaticPrefabPlacement[] {
  const s = WIND_FARM.site;
  const out: StaticPrefabPlacement[] = [];
  for (let n = 0; out.length < TUFTS && n < 8000; n++) {
    const x = s.minX + hash01(n * 4) * (s.maxX - s.minX);
    const z = s.minZ + hash01(n * 4 + 1) * (s.maxZ - s.minZ);
    if (Math.abs(z - crestAt(x)) > 10) continue;
    // Not in the bare cable trench (3 m north of the masts), where the paint is bare earth.
    if (Math.abs(z - (crestAt(x) + TRENCH_Z)) < 2) continue;
    if (keepOut.some((c) => Math.hypot(x - c.x, z - c.z) < c.r)) continue;
    if (track.some((pts) => pts.some((p, i) => i > 0 && distToSeg(x, z, pts[i - 1], p) < 3.5))) continue;
    out.push({
      id: 'grass-tuft', x, y: heightAt(x, z), z,
      rot: [TUFT_LEAN, hash01(n * 4 + 2) * Math.PI * 2, 0],
      scale: 1.5 + hash01(n * 4 + 3) * 1.5,
    });
  }
  return out;
}

/** A thin dark cable lying on the ground from a to b (a long flat box). */
function cableRun(pts: [number, number][], mat: THREE.Material, thick: number): THREE.Group {
  const grp = new THREE.Group();
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
    const len = Math.hypot(bx - ax, bz - az);
    const mx = (ax + bx) / 2, mz = (az + bz) / 2;
    const m = new THREE.Mesh(new THREE.BoxGeometry(thick, thick, len + 0.2), mat);
    m.position.set(mx, heightAt(mx, mz) + thick / 2 + 0.05, mz);
    m.rotation.y = Math.atan2(bx - ax, bz - az);
    grp.add(m);
  }
  return grp;
}

/** The pinwheel masts (static) and rotors (one small group each), the control hut, the substation, vignettes. */
export function buildWindFarm(scene: THREE.Scene, boxes: Box[]): void {
  rotors.length = 0;
  printed = [];
  placedIds = [];
  nameList = [];
  const life = new THREE.Group();
  life.name = 'pinwheel-ridge';
  const g = (x: number, z: number): number => heightAt(x, z);
  const pieces: HomePiece[] = [];
  const add = (p: HomePiece): HomePiece => { pieces.push(p); placedIds.push(p.prefab); return p; };
  const signAdd = (o: SignBoardOpts): void => sign(o, add, life);

  const mastFront = front('giant-pinwheel-mast', 1.5, MAST_SCALE);
  const mastBack = back('giant-pinwheel-mast', 1.5, MAST_SCALE);

  // The masts: solid is the plinth (the 4 x 4 m footprint at scale 2, its name plate on the front face), whatever the prefab's own bounds.
  for (const p of WIND_FARM.pinwheels) {
    add({ prefab: 'giant-pinwheel-mast', x: p.x, z: p.z, yaw: p.yaw, scale: MAST_SCALE, solid: false });
    boxes.push({ minX: p.x - 1.6, maxX: p.x + 1.6, minZ: p.z - 1.6, maxZ: p.z + 1.6, h: g(p.x, p.z) + PINWHEEL_SIZE.hub });
  }

  // The hut and the substation (the track meets the hut's door side, north).
  const hut = WIND_FARM.hut, sub = WIND_FARM.substation;
  add({ prefab: 'pinwheel-control-hut', x: hut.x, z: hut.z, yaw: hut.yaw });
  add({ prefab: 'pinwheel-substation', x: sub.x, z: sub.z, yaw: sub.yaw });
  const hutFront = front('pinwheel-control-hut', 2.5);
  const subFront = front('pinwheel-substation', 2.5);
  const hutSn = Math.sin(hut.yaw), hutCs = Math.cos(hut.yaw);

  // Cable drums by the substation and the cable run north downhill toward Turfton (not solid: it lies on the ground).
  add({ prefab: 'cable-drum', x: sub.x + 6, z: sub.z - subFront - 1, yaw: 0.5, solid: false });
  add({ prefab: 'cable-drum', x: sub.x + 8.2, z: sub.z - subFront - 0.2, yaw: 1.8, solid: false });
  const cableMat = new THREE.MeshLambertMaterial({ color: 0x1b1b1f });
  const cx = sub.x - 4;
  life.add(cableRun([[cx, sub.z - 2], [cx, -1250], [cx - 6, -1275], [cx - 4, -1300], [cx - 12, -1320]], cableMat, 0.14));

  // Vignette 1: the HOA's cables at three masts (north side of the plinth: fat black cable, padlocked box, a tag on
  // a small board, the old thin cable cut and coiled).
  for (const i of HOA_MASTS) {
    const p = WIND_FARM.pinwheels[i];
    const bz = p.z - mastBack - 0.3;
    add({ prefab: 'glaze-extra-toolbox', x: p.x - 0.9, z: bz, yaw: Math.PI, scale: 0.7, solid: false });
    add({ prefab: 'rope-coil', x: p.x + 2.2, z: bz - 0.8, yaw: i, scale: 0.5, solid: false });
    signAdd({
      front: 'PROPERTY OF THE ASSOCIATION\n(IT IS MY CABLE. - R.C.)', back: 'DO NOT UNPLUG\n(WE WILL KNOW)',
      x: p.x + 0.9, z: bz - 1.8, yaw: Math.PI, scale: 0.6, bg: HOA_BG,
    });
    life.add(cableRun([[p.x - 0.4, bz + 0.2], [p.x - 0.4, bz - 5], [p.x - 2, bz - 9]], cableMat, 0.3));
  }

  // Vignette 2: Ragwort's names, a hand-painted plate flush on every plinth (the plinth's front face is 2 m out at scale 2).
  WIND_FARM.pinwheels.forEach((p, i) => {
    nameList.push({ name: NAMES[i], colour: p.colour });
    life.add(plateAt(p.x, p.z, p.yaw, mastFront + 0.03, NAMES[i], 0.5, 1.6, 0.6));
  });

  // The cable trench: along the north side of the plinths from mast 1 to mast 10, and a branch down to the substation.
  const trenchPts: [number, number][] = WIND_FARM.pinwheels.map((p) => [p.x, p.z + TRENCH_Z]);
  life.add(cableTrench(trenchPts));
  const near = WIND_FARM.pinwheels.reduce((a, b) => (Math.abs(b.x - sub.x) < Math.abs(a.x - sub.x) ? b : a));
  life.add(cableTrench([[near.x, near.z + TRENCH_Z], [sub.x - 4, sub.z + 1.5]]));
  // A marker stake halfway between each pair of masts, beside the trench (FX14 lead).
  if (getPrefab('plot-stake')) {
    for (let i = 0; i + 1 < WIND_FARM.pinwheels.length; i++) {
      const a = WIND_FARM.pinwheels[i], b = WIND_FARM.pinwheels[i + 1];
      add({ prefab: 'plot-stake', x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 + TRENCH_Z - 0.6, yaw: Math.PI, scale: 1.4, tint: 0xd8342c, solid: false });
    }
  }

  // Vignette 3: a picnic of one beside the hut: bench, thermos (a mug), earmuffs, a spare pinwheel in a flowerpot.
  const px = hut.x + 10, pz = hut.z + 1.5;
  const benchTop = getPrefab('bench') ? prefabBox('bench').max.y : 0.5;
  add({ prefab: 'bench', x: px, z: pz, yaw: Math.PI });
  add({ prefab: 'cocoa-mug', x: px - 0.5, z: pz, yaw: 0.3, y: benchTop, solid: false });
  add({ prefab: 'ammu-range-earmuffs', x: px + 0.5, z: pz, yaw: 0.2, y: benchTop, solid: false });
  add({ prefab: 'flower-pot', x: px + 2, z: pz, yaw: 0, solid: false });
  add({ prefab: 'pinwheel-hat', x: px + 2, z: pz, yaw: 0.4, scale: 0.25, y: getPrefab('flower-pot') ? prefabBox('flower-pot').max.y : 0.3, solid: false });

  // Vignette 4: a hard hat blown onto the substation's fence, and a warning plate.
  const fz = sub.z - subFront - 5;
  const fenceX = sub.x + 12;
  add({ prefab: 'chain-link-fence', x: fenceX, z: fz, yaw: HALF, solid: false });
  add({ prefab: 'chain-link-fence', x: fenceX, z: fz + 4, yaw: HALF, solid: false });
  add({ prefab: 'foreman-hard-hat', x: fenceX, z: fz + 2, yaw: 0.8, y: 1.2, scale: 1.2, solid: false });
  signAdd({
    front: 'HIGH WIND\nHOLD ON TO EVERYTHING\nINCLUDING OPINIONS', x: fenceX - 2.5, z: fz - 0.5, yaw: HALF, bg: PLATE_BG,
  });

  // The substation's blank yellow warning plate (prefab front, z 1.53 at scale 1) gets its words, flush on it.
  life.add(plateAt(sub.x, sub.z, sub.yaw, subFront + 0.03, 'HIGH VOLTAGE.\nHIGHER WIND.', 0.85, 0.84, 0.44, COLOURS.yellow));

  // The track bottom sign, facing the hut track.
  const ts = WIND_FARM.trackStart;
  signAdd({
    front: "PINWHEEL RIDGE\nTURFTON'S LIGHTS\nARE UP HERE", back: 'MIND THE CABLE\nIT IS NOT YOURS',
    x: ts.x + 5, z: ts.z + 3, yaw: 0, bg: PLATE_BG,
  });

  // The hut door: the plate sits on the wall above the door, flush with the door's face (0.03 m out).
  life.add(plateAt(hut.x, hut.z, hut.yaw, hutFront + 0.03, 'KNOCK TWICE.\nI CANNOT HEAR ONCE.', 1.82, 1.3, 0.5, PLATE_BG, -0.5));

  // Wind-bent grass on the crest, kept off the plinths, the hut, the substation and the track.
  const trackPts = trails().filter((t) => t.id.startsWith('trail/pinwheel-track')).map((t) => t.points);
  const keepOut = [
    ...WIND_FARM.pinwheels.map((p) => ({ x: p.x, z: p.z, r: 6 })),
    { x: hut.x, z: hut.z, r: 5 },
    { x: sub.x, z: sub.z, r: 6 },
  ];
  tufts = getPrefab('grass-tuft') ? windBentGrass(keepOut, trackPts) : [];
  if (tufts.length) life.add(buildStaticCells(tufts, { lights: false, name: 'pinwheel-grass' }));

  boxes.push(...buildPieces(scene, pieces, 'pinwheel-ridge'));

  // Rotors: one group each, yaw then spin (Euler order XYZ spins about the rotor's own axis first).
  WIND_FARM.pinwheels.forEach((p, i) => {
    const sn = Math.sin(p.yaw), cs = Math.cos(p.yaw);
    const grp = new THREE.Group();
    grp.name = 'pinwheel-rotor';
    grp.position.set(p.x + sn * ROTOR_FORWARD, g(p.x, p.z) + PINWHEEL_SIZE.hub, p.z + cs * ROTOR_FORWARD);
    grp.rotation.y = p.yaw;
    grp.userData.phase = i * 0.7;
    if (getPrefab('giant-pinwheel-rotor')) {
      const rotor = buildPrefab('giant-pinwheel-rotor', { lights: false, tint: COLOURS[p.colour], trim: 0xffffff });
      rotor.scale.setScalar(ROTOR_SCALE);
      rotor.position.set(0, ROTOR_OFFSET_Y, 0);
      grp.add(rotor);
    }
    life.add(grp);
    registerCull(grp, 'landmark');
    rotors.push(grp);
  });

  // Ragwort's door, 1.5 m in front of the hut.
  const home = homeOf('ragwort');
  if (home) registerHome({ ...home, door: [hut.x + hutSn * (hutFront + 1.5), hut.z + hutCs * (hutFront + 1.5), hut.yaw] });

  scene.add(life);
}

/** Turns the rotors, Ragwort Coilspring, the whoosh. */
export function installWindFarm(deps: JobsDeps): RootwellPart {
  const hut = WIND_FARM.hut;
  const door = homeOf('ragwort')?.door;
  const start: [number, number] = door ? [door[0], door[1]] : [hut.x, hut.z - 4];
  const mast = WIND_FARM.pinwheels[4];
  // Door, round the hut's west side, up the slope to a spot below mast 5's vanes.
  const route: [number, number][] = [start, [start[0] - 14, start[1] + 3], [mast.x + 3, mast.z - 18], [mast.x, mast.z + 7]];
  const lens = route.slice(1).map((p, i) => Math.hypot(p[0] - route[i][0], p[1] - route[i][1]));
  const total = lens.reduce((a, b) => a + b, 0);
  const SPEED = 0.8, LOOK = 5, REST = 3;
  const cycle = (2 * total) / SPEED + LOOK + REST;

  const ragwort = makeGnome(deps.scene, {
    hat: 0xc0c4c8, shirt: 0x7a7f86, pants: 0x7a7f86, skin: 0xe0ac69, boots: 0x222222, beard: null, hair: null,
    freckles: false, dress: false, glasses: true, bowlCut: null,
    ...(getPrefab('pinwheel-hat') ? { equipment: { head: 'pinwheel-hat' } } : {}),
  });
  ragwort.object.name = 'ragwort';
  registerCull(ragwort.object, 'gnome');
  ragwort.object.position.set(start[0], heightAt(start[0], start[1]), start[1]); // W4-1: at his door from the start, not at (0, 0)

  /** Position along the route at distance s. */
  const at = (s: number): { x: number; z: number; yaw: number } => {
    let rest = Math.max(0, Math.min(total, s));
    for (let i = 0; i < lens.length; i++) {
      if (rest <= lens[i] || i === lens.length - 1) {
        const f = lens[i] > 0 ? Math.min(1, rest / lens[i]) : 0;
        const a = route[i], b = route[i + 1];
        return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) };
      }
      rest -= lens[i];
    }
    return { x: start[0], z: start[1], yaw: 0 };
  };

  let whooshIn = 2;
  return {
    update(dt, t) {
      const px = deps.player.x, pz = deps.player.z;
      let nearest = Infinity;
      for (let i = 0; i < WIND_FARM.pinwheels.length; i++) {
        const p = WIND_FARM.pinwheels[i];
        nearest = Math.min(nearest, Math.hypot(px - p.x, pz - p.z));
      }
      if (nearest < SPIN_RANGE) {
        for (const r of rotors) r.rotation.z = t * PINWHEEL_SIZE.spin + (r.userData.phase as number);
      }
      whooshIn -= dt;
      if (whooshIn <= 0) {
        whooshIn = 3 + Math.random() * 2;
        if (nearest < WHOOSH_RANGE) {
          const p = WIND_FARM.pinwheels.reduce((a, b) => (Math.hypot(px - b.x, pz - b.z) < Math.hypot(px - a.x, pz - a.z) ? b : a));
          playAt(ROOTWELL_SOUNDS.turbine, { x: p.x, z: p.z }, { bus: 'ambience' });
        }
      }

      if (Math.hypot(px - hut.x, pz - hut.z) > RAGWORT_RANGE) return;
      // Out to the mast, a look up at the vanes, back to the hut, a rest.
      const m = t % cycle;
      const walk = total / SPEED;
      let s = 0, yaw = 0, speed = SPEED, look = false;
      if (m < walk) { s = m * SPEED; }
      else if (m < walk + LOOK) { s = total; look = true; speed = 0; }
      else if (m < 2 * walk + LOOK) { s = total - (m - walk - LOOK) * SPEED; }
      else { s = 0; speed = 0; }
      const here = at(s);
      yaw = look ? 0 : speed === 0 ? Math.PI : here.yaw + (m > walk + LOOK && m < 2 * walk + LOOK ? Math.PI : 0);
      const y = heightAt(here.x, here.z);
      ragwort.object.position.set(here.x, y, here.z);
      ragwort.object.rotation.y = yaw;
      ragwort.update(gnomeState(here.x, y, here.z, yaw, speed), dt);
      if (look) ragwort.arms.right.rotation.x = -2.5 + Math.sin(t * 2) * 0.1;
    },
  };
}
