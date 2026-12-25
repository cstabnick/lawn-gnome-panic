// The Anthill Observatory and the mound (E13 issue A15a): the dome and its forecourt, Dean's Leap's signs and run-up,
// the ants' three doors with their story, vignettes on the mound, Professor Betony Sextant outside the dome, and the
// sounds of ants and the whirring dome. Stays off the run-up corridor and the landing area (OBSERVATORY in types.ts).
import * as THREE from 'three';
import { LAYER, flatLayer } from '@lawn/depth';
import { buildPrefab, getPrefab } from '@lawn/prefabs';
import { coastNight, lightPool, nightGlowMat } from '../coast/nightLights';
import { registerCull } from '../engine/cull';
import { gnomeState, makeGnome } from '../npc/gnomes';
import { homeOf, registerHome } from '../homes/data';
import { buildPieces, planPieces, prefabBox, signBoard, textPlate, type HomePiece } from '../homes/pieces';
import type { JobsDeps } from '../jobs/types';
import { playAt } from '../sound/bus';
import { propColliders } from '../worldBuild/solidProps';
import { heightAt } from '../terrain/terrain';
import type { Box } from '../types';
import { setTelescopeClock } from './observatoryInterior';
import { questDone } from './questFlags';
import { OBSERVATORY, type RootwellPart } from './types';

const { dome, door, summit } = OBSERVATORY;
const RENT_QUEST = 'sq-anthill-rent';
/** The two looks of the north door (FX14 B5) and the night-only cube; filled by buildObservatory. */
const looks: { unpaid: THREE.Group | null; paid: THREE.Group | null; cube: THREE.Group | null; paidNow: boolean | null } = {
  unpaid: null, paid: null, cube: null, paidNow: null,
};

/** A piece built on its own (not in the static batch) so it can be hidden: the same stance planPieces gives it. */
function stand(p: HomePiece): THREE.Group | null {
  const pl = planPieces([p]).placements[0];
  if (!pl) return null;
  const o = buildPrefab(pl.id, { lights: false, scale: pl.scale ?? 1, tint: pl.tint });
  o.position.set(pl.x, pl.y ?? 0, pl.z);
  o.rotation.y = pl.yaw ?? 0;
  return o;
}

/** Show the paid or unpaid north door (the rent quest). Cheap; does nothing when the state has not changed. */
export function setObservatoryRent(paid: boolean): void {
  if (looks.paidNow === paid) return;
  looks.paidNow = paid;
  if (looks.unpaid) looks.unpaid.visible = !paid;
  if (looks.paid) looks.paid.visible = paid;
}

/** The dome's lit slit and name plate, in the dome's own frame (read from the prefab's parts). */
function domeDetails(): THREE.Group | null {
  const def = getPrefab('anthill-observatory');
  if (!def) return null;
  const base = planPieces([{ prefab: 'anthill-observatory', x: dome.x, z: dome.z, yaw: -Math.PI / 2, solid: false }]).placements[0]?.y
    ?? heightAt(dome.x, dome.z);
  const g = new THREE.Group();
  g.name = 'anthill-dome-details';
  g.position.set(dome.x, base, dome.z);
  g.rotation.y = -Math.PI / 2;
  const glow = nightGlowMat(0xffd27a, 2.0, 0x15171d);
  const deg = Math.PI / 180;
  for (const p of def.parts as unknown as { name?: string; d: number[]; at: number[]; rot?: number[] }[]) {
    if (p.name === 'slit') {
      const rx = (p.rot?.[0] ?? 0) * deg;
      const m = new THREE.Mesh(new THREE.BoxGeometry(p.d[0] * 0.78, p.d[1] * 0.9, 0.02), glow);
      const off = p.d[2] / 2 + 0.02; // 0.02 m proud of the slit's own face
      m.position.set(p.at[0], p.at[1] - Math.sin(rx) * off, p.at[2] + Math.cos(rx) * off);
      m.rotation.x = rx;
      m.name = 'slit-glow';
      g.add(m);
    } else if (p.name === 'name-panel') {
      const ry = (p.rot?.[1] ?? 0) * deg;
      const off = p.d[2] / 2 + 0.03;
      const plate = textPlate('THE ANTHILL OBSERVATORY', p.at[0] + Math.sin(ry) * off, p.at[1], p.at[2] + Math.cos(ry) * off, ry,
        { w: p.d[0] * 0.94, h: p.d[1] * 0.8, bg: 0xe3dcc6, fg: 0x2b2b2b });
      plate.name = 'observatory-name-plate';
      g.add(plate);
    }
  }
  return g;
}
const PLATE_BG = 0xf2e8c8;
const ANT_RED = 0x8a3b2a;

/** How far a prefab reaches along its own front (+z), metres at scale s (1 m while it is not in the catalogue). */
function front(id: string, s = 1): number {
  return getPrefab(id) ? prefabBox(id).max.z * s : 1;
}

/** A plate on a piece's front face, `lateral` metres to its right, `y` above the ground at the piece. */
function plateOn(p: HomePiece, text: string, y: number, w: number, h: number, lateral = 0): THREE.Mesh {
  const d = front(p.prefab, p.scale ?? 1) + 0.05;
  const sn = Math.sin(p.yaw), cs = Math.cos(p.yaw);
  const x = p.x + sn * d + cs * lateral, z = p.z + cs * d - sn * lateral;
  return textPlate(text, x, heightAt(p.x, p.z) + y, z, p.yaw, { w, h, bg: PLATE_BG });
}

/** A flat decal strip along a polyline, following the ground. */
function strip(pts: [number, number][], width: number, color: number, name: string): THREE.Mesh {
  const pos: number[] = [];
  const idx: number[] = [];
  pts.forEach(([x, z], i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    const nx = (-dz / l) * width / 2, nz = (dx / l) * width / 2;
    for (const sgn of [-1, 1]) {
      const px = x + nx * sgn, pz = z + nz * sgn;
      pos.push(px, heightAt(px, pz) + 0.04, pz);
    }
    if (i > 0) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const m = flatLayer(new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }), LAYER.decal);
  const mesh = new THREE.Mesh(g, m);
  mesh.name = name;
  return mesh;
}

/** A flat rectangle lying on the ground, tipped to the slope along its facing. */
function mat(x: number, z: number, yaw: number, w: number, d: number, color: number, name: string): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    flatLayer(new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }), LAYER.decal),
  );
  const sn = Math.sin(yaw), cs = Math.cos(yaw);
  const rise = heightAt(x + sn * d / 2, z + cs * d / 2) - heightAt(x - sn * d / 2, z - cs * d / 2);
  m.rotation.order = 'YXZ';
  m.rotation.set(-Math.PI / 2 - Math.atan2(rise, d), yaw, 0);
  m.position.set(x, heightAt(x, z) + 0.05, z);
  m.name = name;
  return m;
}

/** A thin dark string pegged out in a straight line between two ground points, 0.3 m up. */
function stringLine(x0: number, z0: number, x1: number, z1: number): THREE.Mesh {
  const y0 = heightAt(x0, z0) + 0.3, y1 = heightAt(x1, z1) + 0.3;
  const len = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, len), new THREE.MeshLambertMaterial({ color: 0x1c1c1c }));
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.rotation.order = 'YXZ';
  m.rotation.y = Math.atan2(x1 - x0, z1 - z0);
  m.rotation.x = -Math.atan2(y1 - y0, Math.hypot(x1 - x0, z1 - z0));
  m.name = 'survey-string';
  return m;
}

/** The dome's walls as colliders: four sides, the west one split to leave the door open. */
function domeWalls(): Box[] {
  const r = dome.r - 0.5, t = 1.5;
  const top = Math.max(heightAt(dome.x, dome.z), heightAt(door.x, door.z)) + 7;
  const x0 = dome.x - r, x1 = dome.x + r, z0 = dome.z - r, z1 = dome.z + r;
  return [
    { minX: x0, maxX: x1, minZ: z0, maxZ: z0 + t, h: top },
    { minX: x0, maxX: x1, minZ: z1 - t, maxZ: z1, h: top },
    { minX: x1 - t, maxX: x1, minZ: z0, maxZ: z1, h: top },
    { minX: x0, maxX: x0 + t, minZ: z0, maxZ: dome.z - 2, h: top },
    { minX: x0, maxX: x0 + t, minZ: dome.z + 2, maxZ: z1, h: top },
  ];
}

/** Ants walking up to a door (yaw faces out): `n` in a line, one line in (carrying) and one out. */
function antLines(pieces: HomePiece[], d: { x: number; z: number; yaw: number }, n: number): void {
  const sn = Math.sin(d.yaw), cs = Math.cos(d.yaw);
  for (const [side, inward] of [[-0.7, true], [0.7, false]] as const) {
    for (let i = 0; i < n; i++) {
      const out = 1.6 + i * 1.1 + (i % 3) * 0.15;
      const lat = side + Math.sin(i * 1.7 + (inward ? 0 : 2)) * 0.25;
      pieces.push({
        prefab: 'rootwell-ant', x: d.x + sn * out + cs * lat, z: d.z + cs * out - sn * lat,
        yaw: inward ? d.yaw + Math.PI + Math.sin(i) * 0.15 : d.yaw + Math.sin(i) * 0.15, solid: false,
      });
    }
  }
}

/** The dome, the summit and mound dressing, the ants' doors, Dean's Leap signs. */
export function buildObservatory(scene: THREE.Scene, boxes: Box[]): void {
  const story = new THREE.Group();
  story.name = 'anthill-story';
  const pieces: HomePiece[] = [];
  const add = (p: HomePiece): HomePiece => { pieces.push(p); return p; };

  // The dome: its own walls (the prefab's square box would close the door), so the prefab itself is not solid.
  add({ prefab: 'anthill-observatory', x: dome.x, z: dome.z, yaw: -Math.PI / 2, solid: false });
  boxes.push(...domeWalls());

  // The forecourt: benches on the south-east rim, a lookout telescope on the west rim, lamps, the road-end sign.
  add({ prefab: 'park-bench', x: 1267, z: 172, yaw: 0.8, solid: false });
  add({ prefab: 'park-bench', x: 1259, z: 180, yaw: 0.4, solid: false });
  add({ prefab: 'gsr-telescope-stand', x: 1222, z: 152, yaw: -2.76, solid: false });
  // The four lamps light at night: a glowing head and a pool of light on the ground.
  for (const [x, z] of [[1250, 146], [1270, 148], [1271, 164], [1248, 172]]) {
    add({ prefab: 'garden-lamp-post', x, z, yaw: 0, solid: false });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), nightGlowMat(0xffd27a, 2.2, 0xfff0b0));
    head.position.set(x, heightAt(x, z) + 1.75, z);
    head.name = 'lamp-glow';
    story.add(head, lightPool(x, heightAt(x, z), z, 3.6, 0xffd08a, 0.6));
  }
  /** A free-standing sign board: batched with its neighbours, its plates in the story group. No collider. */
  const board = (o: Parameters<typeof signBoard>[0]): HomePiece => {
    const s = signBoard(o);
    s.piece.solid = false;
    story.add(s.plates);
    return add(s.piece);
  };
  board({ front: 'THE ANTHILL OBSERVATORY\nPLEASE WIPE YOUR FEET\n(THE ANTS LIVE BELOW)', back: 'YOU ARE LEAVING\nTHE OBSERVATORY\n(PLEASE WIPE AGAIN)', x: 1231, z: 184, yaw: 0.2, scale: 1.25 });

  // Dean's Leap: the sign at the run-up start, cones lining its edges, the post beside the lip.
  board({ front: "DEAN'S LEAP\nNOT A SHORTCUT", back: 'NOT A SHORTCUT\n(IT IS A LONGCUT)', x: 1245, z: 184, yaw: 0 });
  for (let z = 140; z <= 178; z += 8) {
    for (const x of [1233, 1243]) add({ prefab: 'site-cone', x, z, yaw: 0, solid: false });
  }
  board({ front: 'THIS WAY DOWN', back: '(THE OTHER WAY\nIS UP)', x: 1246, z: 120, yaw: 0, scale: 0.8 });

  // The ants' doors, stood into the slope in a cut with an earth lintel, with their stories.
  const [north, east, south] = OBSERVATORY.antDoors;
  for (const d of OBSERVATORY.antDoors) {
    add({ prefab: 'ant-door-cut', x: d.x, z: d.z, yaw: d.yaw, y: -0.4, solid: false });
    if (d !== north) add({ prefab: 'ant-door', x: d.x, z: d.z, yaw: d.yaw, y: -0.4 });
    antLines(pieces, d, 10);
  }
  // North (the main door): shut with an invoice and unpaid notices, until the rent is paid; then open, lit, and "PAID".
  {
    const sn = Math.sin(north.yaw), cs = Math.cos(north.yaw);
    const doorPiece: HomePiece = { prefab: 'ant-door', x: north.x, z: north.z, yaw: north.yaw, y: -0.4 };
    boxes.push(...planPieces([doorPiece]).boxes);
    const unpaid = new THREE.Group();
    unpaid.name = 'anthill-north-unpaid';
    const paid = new THREE.Group();
    paid.name = 'anthill-north-paid';
    const put = (g: THREE.Group, p: HomePiece): void => { const o = stand(p); if (o) g.add(o); };
    put(unpaid, doorPiece);
    const bx = north.x + cs * 4.0 + sn * 0.6, bz = north.z - sn * 4.0 + cs * 0.6;
    const invoice = signBoard({ front: 'SUGAR RENT\nOVERDUE\n(AGAIN)', back: 'SEE OTHER SIDE', x: bx, z: bz, yaw: north.yaw, scale: 0.8 });
    invoice.piece.solid = false;
    // The rent board stands solid where it is (its piece is not, so the paid/unpaid swap leaves one collider).
    boxes.push(...propColliders({ id: 'garden-sign', x: bx, y: heightAt(bx, bz), z: bz, yaw: north.yaw, scale: 0.8 }));
    put(unpaid, invoice.piece);
    unpaid.add(invoice.plates);
    for (let i = 0; i < 6; i++) {
      put(unpaid, {
        prefab: 'essay-page', x: north.x + sn * (1.0 + (i % 3) * 0.35) + cs * (i - 2.5) * 0.28,
        z: north.z + cs * (1.0 + (i % 3) * 0.35) - sn * (i - 2.5) * 0.28, yaw: i * 1.1, solid: false,
      });
    }
    put(paid, { prefab: 'ant-door-open', x: north.x, z: north.z, yaw: north.yaw, y: -0.4, solid: false });
    const stamp = signBoard({ front: 'PAID\n●', back: 'PAID\n●', x: bx, z: bz, yaw: north.yaw, scale: 0.7, bg: PLATE_BG, fg: 0xb02a2a });
    stamp.piece.solid = false;
    put(paid, stamp.piece);
    paid.add(stamp.plates);
    const px = north.x + sn * 1.5, pz = north.z + cs * 1.5;
    paid.add(lightPool(px, heightAt(px, pz), pz, 3.2, 0xffb648, 0.7));
    story.add(unpaid, paid);
    looks.unpaid = unpaid;
    looks.paid = paid;
    looks.paidNow = null;
    setObservatoryRent(questDone(RENT_QUEST));
  }
  // East: an empty sugar crate, upside down.
  {
    const sn = Math.sin(east.yaw), cs = Math.cos(east.yaw);
    add({
      prefab: 'sugar-cube-crate', x: east.x + sn * 1.3 + cs * 1.2, z: east.z + cs * 1.3 - sn * 1.2,
      yaw: east.yaw + 0.3, solid: false, y: 0.3,
    });
  }
  // South: a doormat and a sack waiting to be returned.
  {
    const sn = Math.sin(south.yaw), cs = Math.cos(south.yaw);
    story.add(mat(south.x + sn * 1.6, south.z + cs * 1.6, south.yaw, 1.6, 0.9, ANT_RED, 'ant-doormat'));
    const sack = add({ prefab: 'sugar-sack', x: south.x + sn * 2.2 + cs * 1.6, z: south.z + cs * 2.2 - sn * 1.6, yaw: south.yaw + 0.4, solid: false });
    story.add(plateOn(sack, 'RETURN TO SENDER', 0.5, 0.45, 0.16));
    // The night shift's sugar cube, left on the doormat by students; only there at night.
    const cube = new THREE.Group();
    cube.name = 'anthill-night-cube';
    const cx = south.x + sn * 1.3 + cs * 0.3, cz = south.z + cs * 1.3 - sn * 0.3;
    const c = stand({ prefab: 'sugar-cube', x: cx, z: cz, yaw: 0.6, scale: 0.6, y: 0.05, solid: false });
    if (c) cube.add(c);
    cube.visible = false;
    story.add(cube);
    looks.cube = cube;
  }

  // Vignette 1: a landing that went wrong, east of the landing area.
  story.add(strip([[1266, 98], [1268, 90], [1272, 82], [1281, 76]], 0.22, 0x1d1d1d, 'skid-a'));
  story.add(strip([[1267.2, 99], [1269.5, 91], [1273.8, 83], [1282.3, 77.2]], 0.22, 0x1d1d1d, 'skid-b'));
  board({ front: 'LANDING: OPTIONAL', back: 'WALKING BACK:\nMANDATORY', x: 1269, z: 74, yaw: 0, scale: 0.8 });

  // Vignette 2: Sextant's night kit on the summit's south side: a deck chair, a mug, rolled star charts under stones.
  add({ prefab: 'deck-chair', x: 1226, z: 172, yaw: Math.PI, solid: false });
  add({ prefab: 'cocoa-mug', x: 1228.2, z: 172.4, yaw: 0.5, solid: false });
  for (let i = 0; i < 3; i++) {
    add({ prefab: 'rolled-chart', x: 1224.5 + i * 0.9, z: 169.4 + (i % 2) * 0.4, yaw: 0.2 + i * 1.3, scale: 2.2, solid: false });
  }
  add({ prefab: 'garden-rock', x: 1224.9, z: 169.9, yaw: 1, scale: 0.12, solid: false });

  // Vignette 3: the survey the HOA took: a board, a chalk board, a string pegged out dead straight.
  board({ front: 'LEVEL LINE:\nNEARLY', back: 'SURVEYED BY THE HOA\n(ONCE)', x: 1224, z: 135, yaw: Math.PI, scale: 0.7 });
  add({ prefab: 'chalk-equation-board', x: 1226.5, z: 137, yaw: Math.PI, solid: false });
  story.add(stringLine(1224, 135, 1214.5, 131.5));

  boxes.push(...buildPieces(scene, pieces, 'anthill'));
  const details = domeDetails();
  if (details) story.add(details);
  scene.add(story);

  // Sextant lives in the observatory.
  const home = homeOf('betony');
  if (home) registerHome({ ...home, door: [door.x, door.z, door.yaw] });
}

/** Professor Sextant, the ants, sounds. */
export function installObservatory(deps: JobsDeps): RootwellPart {
  setTelescopeClock(() => deps.timeLabel());
  const sextant = makeGnome(deps.scene, {
    hat: 0x2b3f7a, shirt: 0x3b4a6b, pants: 0x2f2f3a, skin: 0xe0ac69, boots: 0x222222, beard: 0xd8d8d8, hair: null,
    freckles: false, dress: false, glasses: true, bowlCut: null,
  });
  sextant.object.name = 'anthill-sextant';
  const sx = door.x - 3.5, sz = door.z + 3.5;
  sextant.object.position.set(sx, heightAt(sx, sz), sz);
  registerCull(sextant.object, 'gnome', { moves: true });
  const home = Math.atan2(-1, -0.4); // towards the sky over the campus, north-west
  let antIn = 5, whirrIn = 12, rentIn = 0;
  return {
    update(dt, t) {
      const p = deps.player;
      rentIn -= dt;
      if (rentIn <= 0) { rentIn = 1; setObservatoryRent(questDone(RENT_QUEST)); }
      if (looks.cube) looks.cube.visible = coastNight() > 0.5;
      if (Math.hypot(p.x - summit.x, p.z - summit.z) < 250) {
        const dx = p.x - sx, dz = p.z - sz;
        const close = Math.hypot(dx, dz) < 6;
        const yaw = close ? Math.atan2(dx, dz) : home;
        sextant.object.rotation.y = yaw;
        sextant.update(gnomeState(sx, heightAt(sx, sz), sz, yaw, 0), dt);
        // Every 8 s she points at the sky for a moment (arms animate in update(), so pose after it).
        if (!close && t % 8 < 1.6) sextant.arms.right.rotation.x = -2.6 + Math.sin(t * 6) * 0.1;
      }
      antIn -= dt;
      if (antIn <= 0) {
        antIn = 5 + Math.random() * 4;
        for (const d of OBSERVATORY.antDoors) {
          if (Math.hypot(p.x - d.x, p.z - d.z) < 25) { playAt('ant-skitter', d, { bus: 'ambience' }); break; }
        }
      }
      whirrIn -= dt;
      if (whirrIn <= 0) {
        whirrIn = 20 + Math.random() * 10;
        if (Math.hypot(p.x - dome.x, p.z - dome.z) < 45) playAt('telescope-whirr', dome, { bus: 'ambience' });
      }
    },
  };
}
